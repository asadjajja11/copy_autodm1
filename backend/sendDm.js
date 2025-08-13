// sendDm.js
// This script logs into Instagram using serialized session data, then sends a DM.

import { IgApiClient, IgLoginRequiredError } from 'instagram-private-api';

// The script now correctly expects four command-line arguments:
// 1. A JSON string of the serialized session data
// 2. The sender's Instagram username (for logging purposes)
// 3. The target recipient's username
// 4. The message to be sent

const [serializedSessionData, senderUsername, targetUsername, message] = process.argv.slice(2);

if (!serializedSessionData || !senderUsername || !targetUsername || !message) {
  // Return an error if any of the required arguments are missing.
  console.log(JSON.stringify({ status: 'error', message: 'Usage: node sendDm.js <session_data_json> <sender_username> <target_username> <message>' }));
  process.exit(1);
}

async function sendDmFromSession(serializedSessionData, senderUsername, targetUsername, message) {
  const ig = new IgApiClient();

  try {
    const sessionData = JSON.parse(serializedSessionData);
    await ig.state.deserialize(sessionData);

    // Verify the session is still valid.
    await ig.account.currentUser();
    console.log(`✅ Session is valid. Sending DM from ${senderUsername} to ${targetUsername}...`);

    // Get the user ID of the target recipient.
    const userId = await ig.user.getIdByUsername(targetUsername);

    // Send the DM to the correct user ID with the correct message.
    await ig.entity.directThread([userId.toString()]).broadcastText(message);
    
    // On success, print a JSON success message to stdout.
    console.log(JSON.stringify({ status: 'success', message: 'DM sent successfully.' }));

  } catch (err) {
    let errorMessage;
    
    // Check for a specific "login required" error.
    if (err instanceof IgLoginRequiredError) {
      errorMessage = "Session expired. A new login is required.";
    } else {
      errorMessage = `An error occurred during DM sending: ${err.message || 'unknown error'}`;
    }

    // On failure, print a JSON error message to stdout.
    console.log(JSON.stringify({ status: 'error', message: errorMessage }));
    process.exit(1);
  }
}

// Call the main function.
sendDmFromSession(serializedSessionData, senderUsername, targetUsername, message);
