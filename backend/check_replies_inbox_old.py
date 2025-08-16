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
    print("[TASK] Starting check for all campaigns...")
    users_ref = db.collection('users')
    
    for user_doc in users_ref.stream():
        user_id = user_doc.id
        print(f"\n[INFO] Processing campaigns for User: {user_id}")
        
        campaigns_ref = users_ref.document(user_id).collection('campaigns')
        
        for campaign_doc in campaigns_ref.stream():
            campaign_id = campaign_doc.id
            campaign_data = campaign_doc.to_dict()
            
            if campaign_data.get("status") == "paused":
                print(f"⏸️ Skipping paused campaign: {campaign_id}")
                continue

            # Make sure session_data exists before calling Node
            if not campaign_data.get("session_data"):
                print(f"[WARN] No session_data found for campaign: {campaign_id}")
                log_event(user_id, campaign_id, "WARN", "No session_data found, skipping reply check.")
                continue

            print(f"[INFO] Calling Node.js script for campaign: {campaign_id}")
            try:
                result = subprocess.run(
                    ["node", "check_replies_inbox.js", user_id, campaign_id],
                    capture_output=True,
                    text=True,
                    timeout=120
                )

                print(f"[NODE_STDOUT]:\n{result.stdout.strip()}")

                node_output_lines = result.stdout.strip().split('\n')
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