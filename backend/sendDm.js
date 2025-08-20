// sendDm.js
// This script loads Instagram session data from cookies, then sends a DM.

import { IgApiClient, IgLoginRequiredError } from 'instagram-private-api';
import fs from "fs";

// Arguments:
// 1. Path to cookies.json (saved from login script) OR raw JSON string
// 2. Sender's username (logging only)
// 3. Target recipient username
// 4. Message to send

const [serializedSessionData, senderUsername, targetUsername, message] = process.argv.slice(2);

if (!serializedSessionData || !senderUsername || !targetUsername || !message) {
  console.log(
    JSON.stringify({
      status: "error",
      message:
        "Usage: node sendDm.js <session_data_json_or_file> <sender_username> <target_username> <message>",
    })
  );
  process.exit(1);
}

async function sendDmFromSession(serializedSessionData, senderUsername, targetUsername, message) {
  const ig = new IgApiClient();

  try {
    let sessionData;

    // 1️⃣ Load session JSON
    if (fs.existsSync(serializedSessionData)) {
      // If it's a file path
      sessionData = JSON.parse(fs.readFileSync(serializedSessionData, "utf-8"));
    } else {
      // Otherwise parse raw JSON string
      sessionData = JSON.parse(serializedSessionData);
    }

    // 2️⃣ If cookies are stringified, parse them
    if (typeof sessionData.cookies === "string") {
      sessionData.cookies = JSON.parse(sessionData.cookies);
    }

    // 3️⃣ Restore IG state
    await ig.state.deserialize(sessionData);

    // Optional: reset device fingerprint (prevents invalid session issues)
    if (sessionData.deviceString) ig.state.deviceString = sessionData.deviceString;
    if (sessionData.uuid) ig.state.uuid = sessionData.uuid;
    if (sessionData.deviceId) ig.state.deviceId = sessionData.deviceId;
    if (sessionData.phoneId) ig.state.phoneId = sessionData.phoneId;

    // 4️⃣ Validate session
    const me = await ig.account.currentUser();
    console.error(`✅ Logged in as: ${me.username}`);
    console.error(`📩 Sending DM from ${senderUsername} to ${targetUsername}...`);

    // 5️⃣ Get recipient userId
    const userId = await ig.user.getIdByUsername(targetUsername);
    if (!userId) throw new Error(`Could not resolve username: ${targetUsername}`);

    // 6️⃣ Send message
    await ig.entity.directThread([userId.toString()]).broadcastText(message);

    console.log(JSON.stringify({ status: "success", message: "DM sent successfully." }));
  } catch (err) {
    let errorMessage;

    if (err instanceof IgLoginRequiredError) {
      errorMessage = "❌ Session expired. Please log in again.";
    } else {
      errorMessage = `❌ Error: ${err.message || "unknown error"}`;
    }

    console.error(errorMessage);
    console.log(JSON.stringify({ status: "error", message: errorMessage }));
    process.exit(1);
  }
}

// Run main
sendDmFromSession(serializedSessionData, senderUsername, targetUsername, message);