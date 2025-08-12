#-----------------------------------------------------------------------------------------------------------
"""
playwright_dm_helper.py

DESCRIPTION:
-------------
This helper module wraps your **Playwright automation logic**
for sending a single Instagram DM using stored cookies,
AND now fetches the profile’s display name to store in Firestore.

Key flow:
1️⃣ Loads an Instagram login session from a cookie JSON file.
2️⃣ Uses Playwright's Chromium browser in headless mode.
3️⃣ Navigates to the target user's profile → extracts display name.
4️⃣ Clicks the 'Message' button.
5️⃣ Fills in the message → presses 'Enter' to send.
6️⃣ Updates the lead with the fetched display name.

Used by:
`dm_tasks.py` → `send_dm_task()` calls `send_dm()` via `asyncio.run()`

--------------------------------------
"""

import asyncio
import os
import random
import re
from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeout

import firebase_admin
from firebase_admin import credentials, firestore

# --- Firestore setup ---
FIREBASE_CREDENTIALS = "firebase_admin.json"

if not firebase_admin._apps:
    try:
        if os.path.exists(FIREBASE_CREDENTIALS):
            cred = credentials.Certificate(FIREBASE_CREDENTIALS)
            firebase_admin.initialize_app(cred)
            print("[DEBUG] Firebase Admin SDK initialized in dm_tasks.py.")
        else:
            raise FileNotFoundError(f"Firebase credentials file not found at: {FIREBASE_CREDENTIALS}")
    except Exception as e:
        print(f"[ERROR] Failed to initialize Firebase Admin SDK: {e}")
        raise


db = firestore.client()

# -----------------------------------------------
# Utility: Add a small random delay to mimic human interaction
# -----------------------------------------------
async def human_delay(min_ms=300, max_ms=900):
    await asyncio.sleep(random.uniform(min_ms / 1000, max_ms / 1000))

# -----------------------------------------------
# Main function: send_dm
# Uses Playwright to:
#  - Load Instagram with cookies
#  - Verify logged in
#  - Go to target profile
#  - Extract display name
#  - Click 'Message'
#  - Fill & send DM
#  - Update Firestore lead with display name
# -----------------------------------------------
async def send_dm(username, message, cookie_file, user_id=None, campaign_id=None, lead_id=None):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)

        if not os.path.exists(cookie_file):
            raise FileNotFoundError(f"Cookie file not found: {cookie_file}")

        context = await browser.new_context(storage_state=cookie_file)
        page = await context.new_page()

        await page.goto("https://www.instagram.com/")
        try:
            await page.wait_for_selector('nav', timeout=8000)
        except PlaywrightTimeout:
            raise Exception("Invalid Instagram session: please update your cookie file")

        print(f"[Playwright] ✅ Logged in. Sending DM to {username}...")

        profile_url = f"https://www.instagram.com/{username}/"
        await page.goto(profile_url)
        await page.wait_for_selector('main')

        # --------- ✅ Extract Display Name ----------
        # --------- ✅ Extract Display Name ----------
        spans = await page.query_selector_all('span')
        print(f"[Playwright] Found {len(spans)} spans.")
        display_name = None
        username_clean = username.strip().lower()

        for span in spans:
            txt_raw = await span.inner_text()
            txt = txt_raw.strip()
            txt_lower = txt.lower()

            if not txt:
                continue
            if txt_lower == username_clean:
                continue
            if any(word in txt_lower for word in ["posts", "followers", "following"]):
                continue

            # 🚫 Reject typical K/M/B numbers like "14.4K"
            if re.match(r"^[0-9,.]+[KMBkmb]?$", txt.replace(" ", "")):
                continue

            # 🚫 Also reject short plain numbers
            if txt.replace(" ", "").replace(".", "").isdigit():
                continue

            # ✅ This is probably your display name
            display_name = txt
            break

        if display_name:
            print(f"[Playwright] ✅ Display name: {display_name}")
        else:
            display_name = f"@{username}"
            print(f"[Playwright] ⚠️ Fallback Display name used: {display_name}")


        # --------- ✅ Save Display Name to Firestore ----------
        if display_name and user_id and campaign_id and lead_id:
            lead_ref = (
                db.collection('users')
                .document(user_id)
                .collection('campaigns')
                .document(campaign_id)
                .collection('leads')
                .document(lead_id)
            )
            lead_ref.update({
                'display_name': display_name.strip().lower()
            })
            print(f"[Firestore] ✅ Updated lead with display name: {display_name}")

        # --------- ✅ Continue sending DM ----------
        selectors = [
            'text=Message',
            'text=Send Message',
            'button[aria-label="Message"]',
            'button:has-text("Message")'
        ]

        msg_btn = None
        for selector in selectors:
            try:
                msg_btn = await page.wait_for_selector(selector, timeout=5000)
                if msg_btn:
                    break
            except PlaywrightTimeout:
                continue

        if not msg_btn:
            raise Exception(f"Message button not found for {username}")

        await msg_btn.click()
        await human_delay(500, 1200)

        box = await page.wait_for_selector(
            '//div[@contenteditable="true" and @role="textbox"]',
            timeout=10000
        )
        await box.fill(message)
        await human_delay(200, 600)
        await box.press('Enter')

        print(f"[Playwright] ✅ DM sent to {username}")

        await human_delay(1000, 2500)
        await browser.close()
