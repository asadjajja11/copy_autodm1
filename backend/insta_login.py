# insta_login.py
# This module handles the connection to Instagram by running a Node.js script
# to convert cookies and save session data in Firestore.

import json
import subprocess
from fastapi import APIRouter
from pydantic import BaseModel
from firebase_admin import firestore
import os
from crypto import encrypt_data  # Import the encrypt_data function for future use

router = APIRouter()

# Input from frontend only needs user_id and campaign_id
class ConnectInput(BaseModel):
    user_id: str
    campaign_id: str

@router.post("/instagram/connect")
async def connect_to_instagram(data: ConnectInput):
    user_id = data.user_id
    campaign_id = data.campaign_id

    db = firestore.client()
    campaign_ref = (
        db.collection("users")
        .document(user_id)
        .collection("campaigns")
        .document(campaign_id)
    )

    try:
        # 🔹 Fetch campaign to get ig_username
        campaign_doc = campaign_ref.get()
        if not campaign_doc.exists:
            return {"status": "error", "message": "Campaign not found."}

        ig_username = campaign_doc.to_dict().get("ig_username")
        if not ig_username:
            return {"status": "error", "message": "ig_username missing in campaign."}
        
        command_to_run = ["node", "cookie_converter.mjs", ig_username]
        print(f"\n--- 🐍 PYTHON: About to run command ---")
        print(command_to_run)
        # --- END DEBUG BLOCK ---

        # 🔹 Run Node.js script with ig_username argument
        result = subprocess.run(
            command_to_run,
            capture_output=True,
            text=True,
            check=True,
        )
            # --- ADD THIS DEBUG BLOCK ---
        print(f"\n--- 🐍 PYTHON: Subprocess finished ---")
        print(f"STDOUT from Node:\n---\n{result.stdout}\n---")
        print(f"STDERR from Node:\n---\n{result.stderr}\n---")
    # --- END DEBUG BLOCK ---

        # Parse the JSON output from the Node.js script
        node_output = json.loads(result.stdout.strip())

        if node_output.get("status") == "error":
            error_message = node_output.get("message", "Login script failed with an unknown error.")
            print(f"❌ Login script failed: {error_message}")
            campaign_ref.update({"cookie_status": "invalid"})
            return {"status": "error", "message": error_message}

        # If success, extract the session data
        serialized_session_data = node_output.get("session_data")

        # 🔐 NEW: Encrypt the session data before saving it
        encrypted_session_data = encrypt_data(json.dumps(serialized_session_data))

        # Save session data and mark cookie as valid
        if encrypted_session_data:
            campaign_ref.set(
                {
                    "session_data": encrypted_session_data, # <-- Store the encrypted data
                    "cookie_status": "valid",
                },
                merge=True,
            )
            print("✅ Session data and cookie status saved to Firestore.")
            return {"status": "success", "message": "Instagram connected successfully."}
        else:
            # Handle the error from the encryption function
            return {"status": "error", "message": "Failed to encrypt session data."}

    except Exception as e:
        print(f"❌ Error during connection: {str(e)}")
        campaign_ref.update({"cookie_status": "invalid"})
        return {"status": "error", "message": f"An error occurred: {str(e)}"}