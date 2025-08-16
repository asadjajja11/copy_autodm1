from fastapi import APIRouter, UploadFile, File, Form
from firebase_admin import firestore
from datetime import datetime, timezone, timedelta
from plan_limits import get_plan_limits
import uuid
import json
import pandas as pd

router = APIRouter()

def get_firestore_client():
    return firestore.client()

def log_event(user_id: str, campaign_id: str, level: str, message: str):
    db = get_firestore_client()
    db.collection("users").document(user_id).collection("logs").add({
        "campaign_id": campaign_id,
        "level": level,  # e.g., "info", "error"
        "message": message,
        "timestamp": datetime.now(timezone.utc)
    })

@router.post("/campaigns/create")
async def create_campaign(
    user_id: str = Form(...),
    campaign_id: str = Form(...),
    # ig_account_name: str = Form(...), 
    columns: str = Form(...),  # JSON string like {"username": "Username", "message": "DM"}
    file: UploadFile = File(...)
):
    db = get_firestore_client()

    try:
        log_event(user_id, campaign_id, "info", "Starting campaign creation.")
        # 🔍 Load column mapping from frontend
        column_mappings = json.loads(columns)
        username_col = column_mappings.get("username", "username")
        message_col = column_mappings.get("message", "message")

        # 📥 Load file
        if file.filename.endswith('.csv'):
            try:
                df = pd.read_csv(file.file, encoding='utf-8')
            except UnicodeDecodeError:
                df = pd.read_csv(file.file, encoding='cp1252')
        elif file.filename.endswith('.xlsx'):
            df = pd.read_excel(file.file, engine='openpyxl')
        else:
            return {"success": False, "error": "Unsupported file format."}
        
        if username_col not in df.columns or message_col not in df.columns:
            return {"success": False, "error": "Missing required columns in uploaded file."}
        
        # 🚫 Limit very large uploads
        if len(df) > 1000:
            log_event(user_id, campaign_id, "error", f"Upload too large: {len(df)} rows")
            return {"success": False, "error": "File too large. Max 1000 rows allowed."}

        # 📁 User & campaign references
        user_ref = db.collection("users").document(user_id)
        # ✅ Initialize user document with cookie_status and combined_success_rate (if not present)
        user_snapshot = user_ref.get()
        if user_snapshot.exists:
            user_data = user_snapshot.to_dict()
            if 'success_rate' not in user_data:
                user_ref.update({'success_rate': 0.0, 'plan': 'free', 'dm_quota_used': 0 , 'credits_used': 0, 'credits_per_month' : 100 , 'dms_per_month' : 100, "campaign_limit": 1})
        else:
            user_ref.set({'success_rate': 0.0, 'plan': 'free', 'dm_quota_used': 0 , 'credits_used': 0, 'credits_per_month' : 100 , 'dms_per_month' : 100, "campaign_limit": 1})

        # 🔐 Enforce campaign limit based on user's plan
        if user_snapshot.exists:
            user_data = user_snapshot.to_dict()
            user_plan = user_data.get("plan", "free")
            limits = get_plan_limits(user_plan)

            if limits["campaign_limit"] is not None:
                # Count existing campaigns for the user
                user_campaigns = user_ref.collection("campaigns").stream()
                campaign_count = sum(1 for _ in user_campaigns)
                
                if campaign_count >= limits["campaign_limit"]:
                    return {
                        "success": False,
                        "error": f"Your current plan ({user_plan}) allows only {limits['campaign_limit']} total campaigns."
                    }
        
        campaign_ref = user_ref.collection("campaigns").document(campaign_id)

        # 🧠 Default fields
        rate_limit_per_hour = 1
        campaign_data = {
            'name': campaign_id,  # <-- ADD THIS LINE
            # 'ig_account_name': ig_account_name,
            'status': 'pending',
            'cookie_file': "",
            'rate_limit_per_hour': rate_limit_per_hour,
            'cookie_status': '',  # Will be "valid" or "invalid" later
            'current_rate': 1,
            'total_sent': 0,
            'total_replies': 0,
            'response_rate': 0,
            'success_rate': 0
        }

        now = datetime.now(timezone.utc)
        send_gap_hours = 2.4
        current_total = 0

        # 🔁 If campaign already exists, resume it
        campaign_doc = campaign_ref.get()
        if campaign_doc.exists:
            existing = campaign_doc.to_dict()
            current_total = existing.get('total_sent', 0)
            campaign_data['current_rate'] = existing.get('current_rate', 1)
            campaign_data['total_sent'] = current_total
            print(f"Resuming campaign with total_sent: {current_total}")
            campaign_ref.set(campaign_data, merge=True)
        else:
            campaign_ref.set(campaign_data)

        # 🔄 Add leads
        added_count = 0
        for _, row in df.iterrows():
            try:
                username = str(row.get(username_col, "")).strip().lower()
                message = str(row.get(message_col, "")).strip()
                if not username or not message:
                    continue

                if current_total >= 70 and current_total < 210:
                    rate = 2
                elif current_total >= 210 and current_total < 420:
                    rate = 3
                elif current_total >= 420:
                    rate = 4
                else:
                    rate = 1

                gap = send_gap_hours / rate
                # send_at = now + timedelta(hours=gap * current_total)
                send_at = now

                lead_ref = campaign_ref.collection("leads").document()
                lead_ref.set({
                    'username': username,
                    'message': message,
                    'status': 'pending',
                    'scheduled_at': send_at,
                    'updated_at': datetime.now(timezone.utc)
                })

                current_total += 1
                added_count += 1

            except Exception as lead_error:
                error_msg = f"Failed to process lead row: {row.to_dict()} | Error: {str(lead_error)}"
                print(f"[ERROR] {error_msg}")
                log_event(user_id, campaign_id, "error", error_msg)
        campaign_ref.update({'total_contacts': added_count})
        log_event(user_id, campaign_id, "info", f"Campaign created with {added_count} leads.")
        return {
            "success": True,
            "message": f"Campaign '{campaign_id}' created with {added_count} leads.",
            "path": f"users/{user_id}/campaigns/{campaign_id}"
        }

    except Exception as e:
        log_event(user_id, campaign_id, "error", f"Campaign creation failed: {str(e)}")
        return {"success": False, "error": str(e)}