# insta_login.py (Updated to store session data directly in Firestore)

import json
import subprocess
from fastapi import APIRouter
from pydantic import BaseModel
from firebase_admin import firestore

router = APIRouter()

# The Pydantic model now includes the username and password from the frontend
class ConnectInput(BaseModel):
    user_id: str
    campaign_id: str
    username: str
    password: str

@router.post("/instagram/connect")
async def connect_to_instagram(data: ConnectInput):
    user_id = data.user_id
    campaign_id = data.campaign_id
    username = data.username
    password = data.password
    
    try:
        # Use subprocess to run the Node.js script to get the serialized session data.
        # This approach is a cleaner replacement for your old Playwright code.
        result = subprocess.run(
            ["node", "insta_login.js", username, password],
            capture_output=True,
            text=True,
            check=False
        )
        
        # Parse the JSON output from the Node.js script.
        # This is a much more reliable way to communicate between processes.
        node_output = json.loads(result.stdout)
        
        # Check the status field from the Node.js output.
        if node_output.get("status") == "error":
            error_message = node_output.get("message", "Login script failed with an unknown error.")
            print(f"❌ Login script failed: {error_message}")
            return {"status": "error", "message": error_message}

        # If the status is success, extract the session data.
        serialized_session_data = node_output.get("session_data")
        
        # Save the serialized session data directly into Firestore.
        db = firestore.client()
        campaign_ref = db.collection("users").document(user_id).collection("campaigns").document(campaign_id)
        
        # Store the entire serialized session data object and the username.
        campaign_ref.set({
            "session_data": serialized_session_data,
            "ig_username": username
        }, merge=True)

        print("✅ Session data saved to Firestore.")
        return {"status": "success", "message": "Instagram connected successfully."}

    except Exception as e:
        print(f"❌ Error during connection: {str(e)}")
        return {"status": "error", "message": f"An error occurred: {str(e)}"}
