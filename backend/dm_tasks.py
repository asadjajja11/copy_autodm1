"""
dm_tasks.py

DESCRIPTION:
-------------
This file defines your Celery tasks for Instagram DM automation.

1️⃣ schedule_dms_from_db:
   - Runs every minute.
   - Picks leads with status='pending' & scheduled_at <= now.
   - Marks them 'queued' & fires send_dm_task.

2️⃣ send_dm_task:
   - Uses Playwright to send the DM.
   - If success → marks lead 'done'.
   - If fatal fail → marks lead 'broken' with reason.
   - Never leaves leads stuck as 'queued'.
"""

import datetime
from datetime import timezone

from celery_app_config import celery_app

import firebase_admin
from firebase_admin import credentials, firestore
import os
import asyncio
from plan_limits import get_plan_limits
from playwright_dm_helper import send_dm as async_send_dm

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
            
            if data.get("status") == "paused":
                print(f"⏸️ Skipping paused campaign: {campaign_id}")
                continue

            cookie_file = data.get('cookie_file')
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

            leads_query = campaign_ref.collection('leads') \
                .where('status', '==', 'pending') \
                .where('scheduled_at', '<=', now) \
                .limit(current_rate)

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

                    send_dm_task.delay(user_id, campaign_id, lead_id, username, message, cookie_file)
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

@celery_app.task(queue='dm_queue') 
def send_dm_task(user_id, campaign_id, lead_id, username, message, cookie_file):
    print(f"[SEND] Sending DM to {username}")

    user_ref = db.collection("users").document(user_id)
    campaign_ref = user_ref.collection("campaigns").document(campaign_id)
    campaign_doc = campaign_ref.get()
    if not campaign_doc.exists:
        print(f"[ERROR] Campaign not found: {campaign_id}")
        return

    if not cookie_file:
        print(f"[ERROR] Missing cookie_file for {campaign_id}")
        return

    lead_ref = campaign_ref.collection('leads').document(lead_id)

    try:
        asyncio.run(async_send_dm(username, message, cookie_file, user_id, campaign_id, lead_id))
        print(f"[SUCCESS] DM sent to {username}")

        try:
            user_ref.update({
                "dm_quota_used": firestore.Increment(1),
                "cookie_status": "valid"
            })
            print(f"[QUOTA] Incremented dm_quota_used and marked cookie valid for {user_id}")
        except Exception as e:
            print(f"[ERROR] Failed to update user quota or cookie: {e}")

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
            campaign_data = campaign_doc.to_dict()
            current_total = campaign_data.get("total_sent", 0) + 1
            campaign_ref.update({'total_sent': current_total})
            print(f"[DEBUG] total_sent incremented to {current_total}")
        except Exception as e:
            print(f"[ERROR] Failed to increment total_sent: {e}")

        try:
            campaign_data = campaign_doc.to_dict()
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
        print(f"[ERROR] Playwright failed: {e}")
        log_event(user_id, campaign_id, "error", f"Playwright error for @{username}: {e}")

        error_message = str(e).lower()
        is_cookie_issue = any(sub in error_message for sub in [
            "cookie", "authentication", "login required", "session expired", "not logged in"
        ])

        if is_cookie_issue:
            try:
                user_ref.update({"cookie_status": "invalid"})
                print(f"[COOKIE] Marked user {user_id} cookie as INVALID.")
            except Exception as ce:
                print(f"[ERROR] Failed to update cookie_status to invalid: {ce}")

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

from check_replies_inbox import main as check_replies_main

@celery_app.task(queue='reply_queue')
def check_replies_inbox_task():
    print("[TASK] Checking Instagram inbox replies...")
    asyncio.run(check_replies_main())
