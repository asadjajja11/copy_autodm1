# email_notifier.py
import smtplib
from email.mime.text import MIMEText
import firebase_admin
from firebase_admin import credentials, firestore
import os

# Ensure Firebase Admin SDK is initialized
# This is a safe check, as dm_tasks.py will already have done this
if not firebase_admin._apps:
    try:
        # Assumes firebase_admin.json is in the same directory
        cred = credentials.Certificate("firebase_admin.json")
        firebase_admin.initialize_app(cred)
        print("[DEBUG] Firebase Admin SDK initialized in email_notifier.py.")
    except Exception as e:
        print(f"[ERROR] Failed to initialize Firebase Admin SDK in email_notifier.py: {e}")
        # The main task will likely handle this error, but we'll print it here too
        
db = firestore.client()

def get_user_data(user_id):
    """
    Fetches user data from Firestore for a given user ID.
    
    Args:
        user_id (str): The ID of the user document.
        
    Returns:
        dict: The user's data, or None if not found.
    """
    try:
        user_ref = db.collection("users").document(user_id)
        user_doc = user_ref.get()
        if user_doc.exists:
            return user_doc.to_dict()
        else:
            print(f"[ERROR] User document not found for user_id: {user_id}")
            return None
    except Exception as e:
        print(f"[ERROR] Failed to fetch user data for {user_id}: {e}")
        return None

def send_cookie_invalid_email(user_id: str):
    """
    Sends a friendly email to the user when their Instagram session is invalid.
    
    This function is robust and dynamic, fetching the user's name and email
    from Firestore and using environment variables for the email service.
    
    Args:
        user_id (str): The Firestore ID of the user whose cookie is invalid.
    """
    user_data = get_user_data(user_id)
    if not user_data:
        print(f"[INFO] Skipping email notification. User data not found for user ID: {user_id}")
        return

    user_email = user_data.get("email")
    user_first_name = user_data.get("displayName", "there").split(' ')[0] # Use first word of name or 'there' as fallback
    
    if not user_email:
        print(f"[WARN] No email address found for user ID: {user_id}. Cannot send notification.")
        return

    # Load email credentials from environment variables for security
    sender_email = os.getenv("SENDER_EMAIL")
    sender_password = os.getenv("SENDER_PASSWORD")
    smtp_server = os.getenv("SMTP_SERVER", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", 587))
    
    if not sender_email or not sender_password:
        print("[ERROR] SENDER_EMAIL or SENDER_PASSWORD environment variables not set. Cannot send email.")
        return

    # --- Email Content ---
    subject = f"Urgent: {user_first_name}, your Instagram account needs attention!"
    body = f"""
Hey {user_first_name},

We're writing to let you know that your Instagram account's session has expired.

This happens sometimes due to Instagram updates or changes to your account. To ensure your campaigns continue running smoothly, you'll need to log back in.

Please head to your dashboard and re-authenticate your Instagram account at your earliest convenience.

If you have any questions, just reply to this email!

Best,
The Team
"""
    
    # Create the email message object
    msg = MIMEText(body)
    msg['Subject'] = subject
    msg['From'] = sender_email
    msg['To'] = user_email
    
    # --- Send the Email ---
    try:
        with smtplib.SMTP(smtp_server, smtp_port) as server:
            server.starttls()  # Secure the connection
            server.login(sender_email, sender_password)
            server.send_message(msg)
        print(f"✅ Successfully sent 'cookie invalid' email to {user_email}.")
    except Exception as e:
        print(f"[ERROR] Failed to send email to {user_email}: {e}")

if __name__ == '__main__':
    # This block allows you to test the script independently
    # Example usage:
    # Set your environment variables first, then run: python email_notifier.py
    print("This is a test run of the email notifier script.")
    # For a real test, you would need a valid user ID with an email in Firestore.
    # Replace 'TEST_USER_ID_HERE' with a valid user ID from your database for testing.
    test_user_id = 'TEST_USER_ID_HERE'
    print(f"Attempting to send a test email to the user with ID: {test_user_id}")
    send_cookie_invalid_email(test_user_id)
