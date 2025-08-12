# insta_dm_helper.py

import json
import subprocess

async def send_dm_with_api(ig_username, serialized_session_data, target_username, message):
    """
    Sends a DM using the Node.js script with the Instagram Private API.
    
    Args:
        ig_username (str): The username of the logged-in Instagram account.
        serialized_session_data (dict): The serialized session data from Firestore.
        target_username (str): The recipient's Instagram username.
        message (str): The message content to send.

    Returns:
        tuple: (bool, str) - a tuple indicating success and a message.
    """
    print(f"[DM Helper] Sending DM to {target_username} via Node.js script...")

    # Serialize the session data to a JSON string for the Node.js script.
    session_data_json = json.dumps(serialized_session_data)
    
    try:
        result = subprocess.run(
            ["node", "sendDm.js", session_data_json, target_username, message],
            capture_output=True,
            text=True,
            check=False
        )

        # Parse the JSON output from the Node.js script.
        node_output = json.loads(result.stdout)
        
        if node_output.get("status") == "success":
            print(f"✅ DM sent successfully to {target_username}.")
            return True, node_output.get("message")
        else:
            error_message = node_output.get("message", "DM script failed with an unknown error.")
            print(f"❌ DM failed for {target_username}: {error_message}")
            return False, error_message

    except Exception as e:
        error_message = f"An unexpected error occurred calling Node.js script: {str(e)}"
        print(f"❌ {error_message}")
        return False, error_message
