# check_replies_task_old.py
import json
import subprocess
import os
import datetime
from datetime import timezone
import firebase_admin
from firebase_admin import credentials, firestore

FIREBASE_CREDENTIALS = "firebase_admin.json"

# --- Firebase Admin SDK Initialization ---
if not firebase_admin._apps:
    if not os.path.exists(FIREBASE_CREDENTIALS):
        raise FileNotFoundError(f"Firebase credentials file not found at: {FIREBASE_CREDENTIALS}")
    cred = credentials.Certificate(FIREBASE_CREDENTIALS)
    firebase_admin.initialize_app(cred)
    print("[DEBUG] Firebase Admin SDK initialized in check_replies_task.py.")

db = firestore.client()

def log_event(user_id: str, campaign_id: str, level: str, message: str):
    """Logs a message to Firestore under /users/{user_id}/logs"""
    try:
        db.collection("users").document(user_id).collection("logs").add({
            "campaign_id": campaign_id,
            "level": level,
            "message": message,
            "timestamp": datetime.datetime.now(timezone.utc)
        })
    except Exception as log_err:
        print(f"[ERROR] Failed to log event: {log_err}")

def check_all_campaigns_for_replies():
    """
    Checks for new replies for all active campaigns using a Node.js script.
    This function has been updated to pass all required arguments to the Node.js script.
    """
    print("[TASK] Starting check for all campaigns...")
    users_ref = db.collection("users")
    
    # This query fetches all campaigns from all users that have a 'valid' cookie status
    campaigns_with_valid_cookies = db.collection_group('campaigns').where('cookie_status', '==', 'valid').stream()

    for campaign_doc in campaigns_with_valid_cookies:
        campaign_data = campaign_doc.to_dict()
        campaign_id = campaign_doc.id
        
        # Extract the user ID from the document reference path
        user_id = campaign_doc.reference.parent.parent.id
        
        # Ensure the session data and username are present
        session_data = campaign_data.get("session_data")
        ig_account_name = campaign_data.get("ig_username")
        
        if not session_data or not ig_account_name:
            print(f"[WARN] Skipping campaign {campaign_id}: Missing session data or Instagram account name.")
            continue
            
        print(f"\n[INFO] Checking campaign {campaign_id} for user {user_id}...")
        
        # Serialize the session data to a JSON string
        session_data_str = json.dumps(session_data)

        try:
            # 💡 CRITICAL FIX: Pass the ig_account_name as the fourth argument
            result = subprocess.run(
                [
                    "node",
                    "check_replies_inbox.js",
                    str(user_id),
                    str(campaign_id),
                    str(ig_account_name),  # NEW: The sender's username
                    session_data_str
                ],
                capture_output=True,
                text=True,
                check=False,
                timeout=180 # 3 minute timeout
            )
            
            # Print Node.js script output for debugging
            print(f"Node.js STDOUT:\n{result.stdout.strip()}")
            if result.stderr:
                print(f"Node.js STDERR:\n{result.stderr.strip()}")

            # Log the result of the Node.js script
            node_output_lines = result.stdout.strip().splitlines()
            if node_output_lines:
                try:
                    final_line = node_output_lines[-1]
                    node_output = json.loads(final_line)
                    if node_output.get("status") == "success":
                        print(f"[INFO] ✅ Successfully checked replies for campaign {campaign_id}.")
                    else:
                        error_message = node_output.get("message", "Unknown error.")
                        print(f"[ERROR] ❌ Node.js script failed for {campaign_id}: {error_message}")
                        log_event(user_id, campaign_id, "ERROR", f"Failed to check replies: {error_message}")
                except json.JSONDecodeError as e:
                    print(f"[ERROR] ❌ Failed to parse JSON from Node.js script for {campaign_id}: {e}")
                    log_event(user_id, campaign_id, "ERROR", f"Failed to parse Node.js output: {result.stdout.strip()}")

        except subprocess.TimeoutExpired:
            print(f"[ERROR] ❌ Node.js script timed out for campaign {campaign_id}.")
            log_event(user_id, campaign_id, "ERROR", "Node.js script timed out.")
        except Exception as e:
            print(f"[ERROR] ❌ Unexpected error: {e}")
            log_event(user_id, campaign_id, "ERROR", f"Subprocess error: {e}")

    print("\n[TASK] Finished checking all campaigns.")

if __name__ == "__main__":
    check_all_campaigns_for_replies()