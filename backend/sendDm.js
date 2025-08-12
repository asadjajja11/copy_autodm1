// sendDm.js
// This script logs into Instagram using serialized session data, then sends a DM.

import { IgApiClient, IgLoginRequiredError } from 'instagram-private-api';

// The script expects a JSON string containing the serialized session data, 
// the target username, and the message as command-line arguments.
const [serializedSessionData, targetUsername, message] = process.argv.slice(2);

if (!serializedSessionData || !targetUsername || !message) {
  // Return an error if arguments are missing.
  console.log(JSON.stringify({ status: 'error', message: 'Usage: node sendDm.js <session_data_json> <target_username> <message>' }));
  process.exit(1);
}

async function sendDmFromSession(serializedSessionData, targetUsername, message) {
  const ig = new IgApiClient();

  try {
    const sessionData = JSON.parse(serializedSessionData);
    await ig.state.deserialize(sessionData);

    // Verify the session is still valid.
    await ig.account.currentUser();
    console.log(`✅ Session is valid. Sending DM to ${targetUsername}...`);

    // Get the user ID of the target recipient.
    const userId = await ig.user.getIdByUsername(targetUsername);

    // Send the DM.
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
sendDmFromSession(serializedSessionData, targetUsername, message);
