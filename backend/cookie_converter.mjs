// cookie_converter.mjs
import { chromium } from "playwright";
import fs from "fs";
import { IgApiClient } from "instagram-private-api";

const INSTAGRAM_URL = "https://www.instagram.com";
const IG_USERNAME = process.argv[2] || "unknown_user";

// --- START: Full Debugging Version ---
console.error(`---  NodeJS: Script started for user: ${IG_USERNAME} ---`);

(async () => {
  try {
    console.error("...[Node] Attempting to launch Playwright browser...");
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext();
    const page = await context.newPage();
    console.error("...[Node] Browser launched successfully.");

    console.error("...[Node] 🌐 Opening Instagram...");
    await page.goto(`${INSTAGRAM_URL}/accounts/login/`, { waitUntil: "networkidle" });

    console.error("...[Node] ✍️ Please log in manually (username, password, and 2FA if needed)...");
    await page.waitForURL("https://www.instagram.com/", { timeout: 0 });
    console.error("...[Node] Login detected! Proceeding to extract cookies.");

    console.error("...[Node] ✅ Extracting cookies from browser...");
    const cookies = await context.cookies();
    console.error(`...[Node] Found ${cookies.length} cookies.`);

    if (cookies.length === 0) {
      throw new Error("No cookies were extracted from the browser session.");
    }

    // ---- Initialize IgApiClient ----
    console.error("...[Node] Initializing instagram-private-api client...");
    const ig = new IgApiClient();
    ig.state.generateDevice(IG_USERNAME);

    console.error("...[Node] Importing browser cookies into the API client...");
    for (const cookie of cookies) {
      const cookieStr = `${cookie.name}=${cookie.value}; Domain=${cookie.domain}; Path=${cookie.path};`;
      await ig.state.cookieJar.setCookie(cookieStr, `https://${cookie.domain}${cookie.path}`);
    }
    console.error("...[Node] Cookie import complete.");

    let me = null;
    try {
      console.error("...[Node] Verifying session with ig.account.currentUser()...");
      me = await ig.account.currentUser();
      console.error("...[Node] Session verified successfully for user:", me.username);
    } catch (err) {
      console.error("...[Node] ⚠️ WARNING: Could not verify session immediately. The session might still be valid. Proceeding anyway.");
    }

    console.error("...[Node] Serializing final session state...");
    const serialized = await ig.state.serialize();
    delete serialized.constants;

    await browser.close();
    console.error("...[Node] Browser closed.");

    const finalOutput = {
      status: "success",
      session_data: serialized,
      username: me?.username || IG_USERNAME
    };

    console.error("\n--- NodeJS: About to print final JSON to stdout ---");
    console.error(JSON.stringify(finalOutput, null, 2)); // Pretty-print for debugging in stderr
    console.error("--- NodeJS: Final print complete ---");

    // This is the ONLY console.log, which goes to Python's stdout
    console.log(JSON.stringify(finalOutput));

  } catch (error) {
    // This catch block ensures ANY crash is reported as valid JSON
    const errorOutput = {
      status: "error",
      message: error.message,
      stack: error.stack // Include stack trace for detailed debugging
    };
    console.error("\n--- NodeJS: SCRIPT CRASHED ---");
    console.error(JSON.stringify(errorOutput, null, 2));
    
    // Also print a simple JSON error to stdout so Python can receive it
    console.log(JSON.stringify({ status: 'error', message: error.message }));
    process.exit(1);
  }
})();