// insta_login.js
// This script uses the instagram-private-api to log in and serialize the session.
// It is intended to be called from the Python backend.

import { IgApiClient, IgLoginBadPasswordError } from 'instagram-private-api';

const [username, password] = process.argv.slice(2);

if (!username || !password) {
  // If arguments are missing, print a JSON error to stdout.
  console.log(JSON.stringify({ status: 'error', message: 'Usage: node insta_login.js <username> <password>' }));
  process.exit(1);
}

async function login() {
  const ig = new IgApiClient();
  ig.state.generateDevice(username);

  try {
    await ig.account.login(username, password);

    const serialized = await ig.state.serialize();
    delete serialized.constants;

    // On success, print the serialized session data and status to stdout.
    console.log(JSON.stringify({ status: 'success', session_data: serialized }));

  } catch (err) {
    // Log the full error object for debugging purposes. This will appear in your console.
    console.error('Full login error:', err);

    let errorMessage;

    // Check if the specific bad password error occurred.
    if (err instanceof IgLoginBadPasswordError) {
      errorMessage = "Login failed: Incorrect username or password.";
    } else {
      // Use the error message if it exists, otherwise provide a default.
      errorMessage = err.message || "An unknown error occurred during login. Please check your credentials and try again.";
    }

    // On failure, print a specific JSON error message to stdout.
    console.log(JSON.stringify({ status: 'error', message: errorMessage }));
    process.exit(1);
  }
}

login();
