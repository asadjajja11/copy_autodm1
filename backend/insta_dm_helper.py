# insta_dm_helper.py

import asyncio
import json
import os

async def send_dm_with_api(ig_username: str, session_data: dict, recipient_username: str, message: str):
    """
    Sends a direct message using the Node.js-based private API script.
    
    This function now captures the full output of the Node.js script to provide
    better error reporting if the script fails.

    :param ig_username: The sender's Instagram username.
    :param session_data: The session data/cookies for authentication.
    :param recipient_username: The recipient's Instagram username.
    :param message: The message to be sent.
    :return: A tuple (success, message) where success is a boolean and message is a string.
    """
    print(f"[DM Helper] Sending DM to {recipient_username} via Node.js script...")

    # We need to serialize the session data into a JSON string to pass it as an argument
    try:
        session_data_json = json.dumps(session_data)
    except TypeError as e:
        return False, f"❌ Failed to serialize session data to JSON: {e}"

    # Corrected path to the Node.js script based on your feedback
    script_path = os.path.join(os.path.dirname(__file__), 'sendDm.js')

    # Construct the command to run the Node.js script.
    # The order of arguments has been swapped to match what the Node.js script is expecting.
    command = [
        'node', 
        script_path, 
        session_data_json,  # Moved to the first argument
        ig_username,        # Moved to the second argument
        recipient_username, 
        message
    ]

    try:
        # Use asyncio.create_subprocess_exec to run the command asynchronously and capture output
        process = await asyncio.create_subprocess_exec(
            *command,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )

        # Await the process to finish and get stdout/stderr
        stdout, stderr = await process.communicate()
        
        stdout_str = stdout.decode().strip()
        stderr_str = stderr.decode().strip()

        print(f"[DM Helper] Node.js script finished with exit code: {process.returncode}")
        print(f"[DM Helper] Node.js STDOUT: {stdout_str}")
        
        if stderr_str:
            print(f"[DM Helper] Node.js STDERR: {stderr_str}")

        # If the process did not exit successfully, return an error
        if process.returncode != 0:
            return False, f"❌ Node.js script exited with code {process.returncode}. STDERR: {stderr_str}"

        # --- FIX: Find the JSON line in the output ---
        json_line = None
        for line in stdout_str.splitlines():
            if line.strip().startswith('{'):
                json_line = line.strip()
                break
        
        if not json_line:
            return False, f"❌ Node.js script produced no valid JSON output. Raw STDOUT: '{stdout_str}'. Raw STDERR: '{stderr_str}'"
        # --- END FIX ---

        # Now, try to parse the JSON output from the identified line
        result = json.loads(json_line)
        
        if result.get("status") == "success":
            return True, "DM sent successfully"
        else:
            return False, f"❌ Node.js script reported failure: {result.get('message', 'No error message provided.')}"

    except FileNotFoundError:
        return False, f"❌ Error: Node.js or the script 'sendDm.js' was not found. Please ensure Node.js is installed and the script exists at {script_path}."
    except json.JSONDecodeError as e:
        return False, f"❌ An unexpected error occurred. The Node.js script did not return valid JSON. Error: {e}. Raw STDOUT: '{stdout_str}'. Raw STDERR: '{stderr_str}'"
    except Exception as e:
        return False, f"❌ An unexpected error occurred calling Node.js script: {e}"
