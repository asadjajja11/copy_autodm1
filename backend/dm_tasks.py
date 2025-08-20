# dm_tasks.py

import datetime
from datetime import timezone
import asyncio
import json
from crypto import decrypt_data     # Import the decrypt_data function for future use
from celery_app_config import celery_app
import subprocess
import firebase_admin
from firebase_admin import credentials, firestore
import os
from plan_limits import get_plan_limits
from email_notifier import send_cookie_invalid_email
from dotenv import load_dotenv # ⬅️ ADD THIS IMPORT

# ⬅️ ADD THIS LINE
load_dotenv() 

# New import for the updated DM helper.
from insta_dm_helper import send_dm_with_api

# NEW: Import the orchestration script for checking replies
from check_replies_inbox_old import check_all_campaigns_for_replies

def log_event(user_id: str, campaign_id: str, level: str, message: str):
    try:
        db.collection("users").document(user_id).collection("logs").add({
            "campaign_id": campaign_id,
            "level": level,
            "message": message,
            "timestamp": datetime.datetime.now(timezone.utc)
        })
    except Exception as log_err:
        print(f"[ERROR] Failed to log event: {log_err}")

# -----------------------------------------------
# Firebase Admin SDK Initialization
# -----------------------------------------------

FIREBASE_CREDENTIALS = "firebase_admin.json"

if not firebase_admin._apps:
    try:
        if os.path.exists(FIREBASE_CREDENTIALS):
            cred = credentials.Certificate(FIREBASE_CREDENTIALS)
            firebase_admin.initialize_app(cred)
            print("[DEBUG] Firebase Admin SDK initialized in dm_tasks.py.")
        else:
            raise FileNotFoundError(f"Firebase credentials file not found at: {FIREBASE_CREDENTIALS}")
    except Exception as e:
        print(f"[ERROR] Failed to initialize Firebase Admin SDK: {e}")
        raise

db = firestore.client()

# -----------------------------------------------
# Task: schedule_dms_from_db
# -----------------------------------------------

@celery_app.task(queue='dm_queue')
def schedule_dms_from_db():
    now = datetime.datetime.now(timezone.utc)
    print(f"[DEBUG] schedule_dms_from_db: Running at {now}")

    user_found = False

    users = db.collection('users').stream()

    for user_doc in users:
        user_found = True
        user_id = user_doc.id
        print(f"[DEBUG] Processing user: {user_id}")
       
        # 🔐 Check DM quota before scheduling anything
        user_ref = db.collection("users").document(user_id)
        user_data = user_ref.get().to_dict()
        user_plan = user_data.get("plan", "free")
        plan_config = get_plan_limits(user_plan)
        allowed_dms = plan_config["dms_per_month"]
        used_dms = user_data.get("dm_quota_used", 0)

        if used_dms >= allowed_dms:
            print(f"❌ User {user_id} has exhausted DM quota ({used_dms}/{allowed_dms}). Skipping all campaigns.")
            continue

        campaigns = user_doc.reference.collection('campaigns').stream()
        campaign_found = False

        for campaign_doc in campaigns:
            campaign_found = True
            campaign_id = campaign_doc.id
            data = campaign_doc.to_dict()
           
            if data.get("status") != "active":
                print(f"⏸️ Skipping campaign {campaign_id} with status: {data.get('status')}")
                continue

            # NEW: Retrieve session_data and ig_username directly from the campaign doc
            session_data = data.get('session_data')
            ig_username = data.get('ig_username')
           
            # Check for required login data
            if not session_data or not ig_username:
                print(f"[ERROR] Missing session_data or ig_username for campaign {campaign_id}. Skipping.")
                log_event(user_id, campaign_id, "error", "Campaign missing session data. Please re-connect Instagram.")
                continue

            total_sent = data.get('total_sent', 0)
            current_rate = data.get('current_rate', 1)
            rate_limit = data.get('rate_limit_per_hour', 1)

            if 70 <= total_sent < 210:
                current_rate = 2
            elif 210 <= total_sent < 420:
                current_rate = 3
            elif total_sent >= 420:
                current_rate = 4
            else:
                current_rate = 1

            if current_rate > rate_limit:
                current_rate = rate_limit

            campaign_ref = campaign_doc.reference
            try:
                campaign_ref.update({'current_rate': current_rate})
                print(f"[DEBUG] Updated current_rate for {campaign_id} → {current_rate}")
            except Exception as e:
                print(f"[ERROR] Failed to update current_rate: {e}")

            stuck_time = now - datetime.timedelta(minutes=15)
            stuck_leads_query = campaign_ref.collection('leads') \
                .where('status', '==', 'queued') \
                .where('updated_at', '<=', stuck_time)

            for stuck_doc in stuck_leads_query.stream():
                try:
                    stuck_doc.reference.update({
                        'status': 'pending',
                        'updated_at': datetime.datetime.now(timezone.utc)
                    })
                    print(f"[FIX] Reset stuck queued lead {stuck_doc.id} → pending")
                except Exception as e:
                    print(f"[ERROR] Failed to reset stuck lead {stuck_doc.id}: {e}")

            leads_query = (
                campaign_ref.collection('leads')
                .where('status', 'in', ['pending', 'queued'])
                .where('scheduled_at', '<=', now)
                .limit(current_rate)
            )

            try:
                leads = list(leads_query.stream())
                print(f"[DEBUG] Found {len(leads)} leads for {campaign_id}.")

                if not leads:
                    print(f"[DEBUG] No leads found. Checking pending...")
                    any_pending = campaign_ref.collection('leads').where('status', '==', 'pending').limit(1).stream()
                    if list(any_pending):
                        print(f"  → There ARE pending leads, maybe date mismatch.")
                    else:
                        print(f"  → No pending leads at all.")

                batch = db.batch()
                queued = 0

                for doc in leads:
                    lead = doc.to_dict()
                    lead_id = doc.id
                    username = lead.get('username')
                    message = lead.get('message')

                    if not username or not message:
                        print(f"[WARN] Skipping {lead_id} due to missing username or message.")
                        continue

                    batch.update(doc.reference, {
                        'status': 'queued',
                        'updated_at': datetime.datetime.now(timezone.utc)
                    })
                    queued += 1

                    # NEW: Pass the required data to the Celery task
                    send_dm_task.delay(user_id, campaign_id, lead_id, username, message, ig_username, session_data)
                    print(f"[QUEUE] Scheduled DM for {username} ({lead_id})")

                if queued > 0:
                    batch.commit()
                    print(f"[DEBUG] Queued {queued} leads for {campaign_id}")
                else:
                    print(f"[DEBUG] No leads queued for {campaign_id}")

            except Exception as e:
                print(f"[ERROR] Failed to process leads for {campaign_id}: {e}")

        if not campaign_found:
            print(f"[DEBUG] No campaigns for user: {user_id}")

    if not user_found:
        print("[DEBUG] No users found.")

    print("[DEBUG] schedule_dms_from_db: Done.")

# -----------------------------------------------
# Task: send_dm_task
# -----------------------------------------------

# NEW: The task now accepts ig_username and session_data
@celery_app.task(queue='dm_queue')
def send_dm_task(user_id, campaign_id, lead_id, username, message, ig_username, serialized_session_data):
    print(f"[SEND] Sending DM to {username}")

    user_ref = db.collection("users").document(user_id)
    campaign_ref = user_ref.collection("campaigns").document(campaign_id)
    lead_ref = campaign_ref.collection('leads').document(lead_id)

    # ⬅️ INSERT THIS NEW DECRYPTION BLOCK HERE
    try:
        # 1. Decrypt the Base64-encoded string
        decrypted_session_data_str = decrypt_data(serialized_session_data)
        
        # 2. Convert the decrypted JSON string to a Python dictionary
        session_data_obj = json.loads(decrypted_session_data_str)
        
    except Exception as e:
        print(f"[ERROR] ❌ Failed to decrypt session data: {e}")
        log_event(user_id, campaign_id, "ERROR", f"Failed to decrypt session data: {e}")
        
        # Mark the lead as broken and exit gracefully
        lead_ref.update({
            'status': 'broken',
            'broken_reason': 'Failed to decrypt session data',
            'failed_at': datetime.datetime.now(timezone.utc),
            'updated_at': datetime.datetime.now(timezone.utc)
        })
        return  # Stop the task here

    try:
        # NEW: Call the new helper function
        success, result_message = asyncio.run(send_dm_with_api(
            ig_username,
            session_data_obj,
            username,
            message
        ))

        if not success:
            # If the helper function returns an error, we raise it here
            raise Exception(result_message)

        print(f"[SUCCESS] DM sent to {username}")

        # ... (rest of the success handling is the same) ...
        # --- UPDATE: Mark the cookie as valid in the campaign document ---
        try:
            campaign_ref.update({
                "cookie_status": "valid"
            })
            print(f"[COOKIE] Marked campaign {campaign_id} cookie as VALID.")
        except Exception as e:
            print(f"[ERROR] Failed to update campaign cookie status to valid: {e}")
        # --- END UPDATE ---

        # --- SEPARATE: Keep the quota update on the user document ---
        try:
            user_ref.update({
                "dm_quota_used": firestore.Increment(1)
            })
            print(f"[QUOTA] Incremented dm_quota_used for {user_id}")
        except Exception as e:
            print(f"[ERROR] Failed to update user quota: {e}")
        # --- END SEPARATE ---

        try:
            lead_ref.update({
                'status': 'done',
                'sent_at': datetime.datetime.now(timezone.utc),
                'updated_at': datetime.datetime.now(timezone.utc)
            })
            print(f"[UPDATE] Marked {username} as done.")
        except Exception as e:
            print(f"[ERROR] Failed to update lead {lead_id} as done: {e}")

        try:
            campaign_data = campaign_ref.get().to_dict()
            current_total = campaign_data.get("total_sent", 0) + 1
            campaign_ref.update({'total_sent': current_total})
            print(f"[DEBUG] total_sent incremented to {current_total}")
        except Exception as e:
            print(f"[ERROR] Failed to increment total_sent: {e}")

        try:
            campaign_data = campaign_ref.get().to_dict()
            total_sent = campaign_data.get("total_sent", 0)
            total_replies = campaign_data.get("total_replies", 0)
            success_rate = round((total_replies / total_sent) * 100, 2) if total_sent else 0

            campaign_ref.update({
                "success_rate": success_rate
            })
            print(f"[DEBUG] Updated success_rate: {success_rate}%")
        except Exception as e:
            print(f"[ERROR] Failed to update success_rate for campaign {campaign_id}: {e}")
           
    except Exception as e:
        # The exception now contains the more detailed message from the helper function
        print(f"[ERROR] DM failed: {e}")
        log_event(user_id, campaign_id, "error", f"DM send error for @{username}: {e}")

        error_message = str(e).lower()
        is_cookie_issue = any(sub in error_message for sub in [
            "session expired", "login required"
        ])

        if is_cookie_issue:
            # --- UPDATE: Mark the cookie as invalid in the campaign document ---
            try:
                campaign_ref.update({"cookie_status": "invalid"})
                print(f"[COOKIE] Marked campaign {campaign_id} cookie as INVALID.")
            except Exception as ce:
                print(f"[ERROR] Failed to update campaign cookie_status to invalid: {ce}")
            # --- END UPDATE ---

        try:
            lead_ref.update({
                'status': 'broken',
                'broken_reason': str(e),
                'failed_at': datetime.datetime.now(timezone.utc),
                'updated_at': datetime.datetime.now(timezone.utc)
            })
            print(f"[WARN] Marked {username} as broken.")
        except Exception as e:
            print(f"[ERROR] Failed to mark {username} as broken: {e}")


# -----------------------------------------------
# Task: check_replies_inbox_task
# -----------------------------------------------
@celery_app.task(queue='reply_queue')
def check_replies_inbox_task():
    """
    This task checks the inbox for all active campaigns for new replies.
    It calls a Node.js subprocess to handle the Instagram API logic.
    """
    print("[TASK] Checking Instagram inbox replies...")
    print("[TASK] Starting check for all running campaigns...")

    try:
        users_stream = db.collection("users").stream()
        for user_doc in users_stream:
            user_id = user_doc.id

            # FIX: Change the query to only check for 'running' campaigns
            campaigns_stream = db.collection("users").document(user_id).collection("campaigns").where("status", "==", "active").stream()

            for campaign_doc in campaigns_stream:
                campaign_id = campaign_doc.id
                campaign_data = campaign_doc.to_dict() # ⬅️ GET CAMPAIGN DATA
                print(f"[INFO] Processing replies for User: {user_id}")
                print(f"[INFO] Calling Node.js script for campaign: {campaign_id}")

                try:
                    # 🔹 New: Decrypt session data
                    encrypted_session_data = campaign_data.get("session_data")
                    if not encrypted_session_data:
                        print(f"[ERROR] ❌ No session data found for campaign: {campaign_id}. Skipping.")
                        continue # Skip to the next campaign

                    decrypted_session_data = decrypt_data(encrypted_session_data)
                    print("✅ Session data decrypted successfully.")

                    # CRITICAL FIX: The subprocess call must only pass userId and campaignId
                    result = subprocess.run(
                        ['node', 'check_replies_inbox.js', user_id, campaign_id, decrypted_session_data],
                        capture_output=True,
                        text=True,
                        check=False,
                        timeout=180 # 3 minute timeout
                    )
                    
                    if result.stderr:
                        print(f"[NODE_STDERR]: {result.stderr.strip()}")
                        
                    json_output = result.stdout.strip()
                    
                    if json_output:
                        try:
                            response_data = json.loads(json_output)
                            print(f"[NODE_STDOUT]: {response_data}")

                            if response_data.get('status') == 'error':
                                error_message = response_data.get('message', 'Unknown Node.js error.')
                                print(f"[ERROR] ❌ Node.js script reported an error for {campaign_id}: {error_message}")
                                log_event(user_id, campaign_id, "error", f"Failed to check replies: {error_message}")
                                
                                # 🚨 NEW: Check specifically for an invalid cookie message
                                if "Session expired" in error_message:
                                    print(f"      [ACTION] Cookie invalid for campaign {campaign_id}. Updating status and sending email.")
                                    # Update Firestore to reflect the invalid status
                                    campaign_ref = db.collection("users").document(user_id).collection("campaigns").document(campaign_id)
                                    campaign_ref.update({"cookie_status": "invalid", "status": "pending"})
                                    # Send the notification email to the user
                                    send_cookie_invalid_email(user_id)
                            else:
                                # Log success
                                print(f"[SUCCESS] ✅ Replies checked successfully for {campaign_id}.")
                                log_event(user_id, campaign_id, "info", f"Replies checked successfully. Found {response_data.get('new_replies', 0)} new replies.")

                        except json.JSONDecodeError:
                            print(f"[ERROR] ❌ Failed to parse JSON output from Node.js script for {campaign_id}")
                            print(f"[ERROR] Node.js script stdout: {json_output}")
                            log_event(user_id, campaign_id, "error", "Failed to parse Node.js output.")
                    else:
                        print(f"[ERROR] ❌ Node.js script for {campaign_id} returned no output.")
                        log_event(user_id, campaign_id, "error", "Node.js script returned no output.")

                except FileNotFoundError:
                    print(f"[ERROR] ❌ Node.js script 'check_replies_inbox.js' not found. Please ensure it is in the same directory.")
                    log_event(user_id, campaign_id, "error", "Node.js script file not found.")
                except subprocess.TimeoutExpired:
                    print(f"[ERROR] ❌ Node.js script timed out for campaign {campaign_id}.")
                    log_event(user_id, campaign_id, "error", "Node.js script timed out.")
                except Exception as e:
                    print(f"[ERROR] ❌ An unexpected error occurred when calling the Node.js script for {campaign_id}: {e}")
                    log_event(user_id, campaign_id, "error", f"Subprocess execution failed: {e}")

    except Exception as e:
        print(f"[ERROR] An error occurred in check_replies_inbox_task: {e}")
    finally:
        print("[TASK] Finished checking all campaigns.")