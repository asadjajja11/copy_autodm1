# check_replies_inbox.py

"""
Description:
------------
✅ Open Instagram Direct Inbox
✅ Scrape only the conversation list using your proven robust span loop
✅ Dismiss 'Not Now' popup reliably
✅ Detect replies by comparing last message snippet
✅ Save replies to Firestore for matching leads
✅ Loops ALL users & ALL campaigns automatically
"""

import asyncio
import os
from datetime import datetime, timezone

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


async def process_campaign(user_id, campaign_id, cookie_file, ig_account_name):
    print(f"[Start] Checking replies for User: {user_id} | Campaign: {campaign_id}")
    
    total_new_replies = 0   # ✅ New: count new replies in this run

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(storage_state=cookie_file)
        page = await context.new_page()

        # Go to Inbox
        await page.goto("https://www.instagram.com/direct/inbox/")
        try:
            await page.wait_for_selector('nav', timeout=10000)
            print("[Playwright] ✅ Inbox loaded.")
        except PlaywrightTimeout:
            print("[WARN] nav not found, trying alt selector for inbox...")

        # ✅ Click 'Not Now' if it pops up
        not_now_selectors = [
            "button:has-text('Not Now')",
            "//button[contains(., 'Not Now')]",
            "text='Not Now'"
        ]
        for selector in not_now_selectors:
            try:
                btn = page.locator(selector)
                await btn.wait_for(timeout=3000)
                await btn.click()
                print(f"[INFO] ✅ Clicked Not Now with: {selector}")
                break
            except PlaywrightTimeout:
                continue

        # Scroll inbox to load more chats
        for _ in range(3):
            await page.mouse.wheel(0, 1000)
            await asyncio.sleep(1)

        # ✅ Use robust role selector: div[role="button"]
        convos = await page.query_selector_all('div[role="button"]')
        print(f"[INFO] Found {len(convos)} convo containers.")

        for i, convo in enumerate(convos[:30]):
            print(f"\n--- Convo {i+1} ---")

            spans = await convo.query_selector_all('span')
            print(f"[INFO] Found {len(spans)} spans in convo.")

            username = None
            preview = None

            for span in spans:
                txt = (await span.inner_text()).strip()
                if not txt:
                    continue
                if txt.endswith(('h', 'm', 'w', 'ago')):
                    continue
                if txt.startswith('You:'):
                    preview = txt
                    continue
                if not username:
                    username = txt  # ✅ Fix: assign txt to username candidate
                    continue
                if not preview and txt != username:
                    preview = txt

            # ✅ After loop: sanitize username properly
            if username:
                username = username.strip().lower()
            else:
                username = "❌"

            preview = preview or "❌"


            # If preview is from you → skip, we don’t count your messages
            if preview.lower().startswith("you:") or "You sent" in preview:
                print(f"[Skip] Your own message to {username}.")
                continue

            # print(f"Username: {username}")
            # print(f"Preview: {preview}")

            # === Match to Firestore ===
            # === Match to Firestore ===
            leads_ref = (
                db.collection('users')
                .document(user_id)
                .collection('campaigns')
                .document(campaign_id)
                .collection('leads')
            )

            # 🔑 Try matching handle OR display_name
            matching_leads = (
                leads_ref
                .where('status', '==', 'done')
                .where('username', '==', username)
                .order_by('sent_at', direction=firestore.Query.DESCENDING)
                .limit(1)
                .stream()
            )

            matched = next(matching_leads, None)

            # 🔑 If not found by handle → try display_name
            if not matched:
                matching_leads_alt = (
                    leads_ref
                    .where('status', '==', 'done')
                    .where('display_name', '==', username)
                    .order_by('sent_at', direction=firestore.Query.DESCENDING)
                    .limit(1)
                    .stream()
                )
                matched = next(matching_leads_alt, None)

            if matched:
                matched_data = matched.to_dict()
                if matched_data.get('reply'):
                    print(f"[Skip] Already stored reply for {username}.")
                else:
                    matched.reference.update({
                        'reply': preview,
                        'replied_at': datetime.now(timezone.utc)
                    })
                    total_new_replies += 1
                    print(f"[Firestore] ✅ Stored reply for {username}")
            else:
                print(f"[Firestore] ⚠️ No matching lead for {username}")


                # ✅ Update total_replies & response_rate for the campaign
        campaign_ref = (
            db.collection('users')
            .document(user_id)
            .collection('campaigns')
            .document(campaign_id)
        )

        campaign_doc = campaign_ref.get()
        if campaign_doc.exists:
            data = campaign_doc.to_dict()
            prev_total_replies = data.get('total_replies', 0)
            new_total_replies = prev_total_replies + total_new_replies

            total_sent = data.get('total_sent', 0)
            if total_sent > 0:
                response_rate = (new_total_replies / total_sent) * 100
            else:
                response_rate = 0

            campaign_ref.update({
                'total_replies': new_total_replies,
                'response_rate': response_rate,
                'success_rate': response_rate  # ✅ For now same
            })

            print(f"[Firestore] ✅ Campaign stats updated: replies={new_total_replies}, response_rate={response_rate:.2f}%")

        
        # === ✅ NEW: Recalculate USER-level success_rate ===
        campaigns = (
            db.collection('users')
            .document(user_id)
            .collection('campaigns')
            .stream()
        )

        sum_sent = 0
        sum_replies = 0

        for c in campaigns:
            c_data = c.to_dict()
            sum_sent += c_data.get('total_sent', 0)
            sum_replies += c_data.get('total_replies', 0)

        if sum_sent > 0:
            overall_success_rate = (sum_replies / sum_sent) * 100
        else:
            overall_success_rate = 0

        db.collection('users').document(user_id).update({
            'success_rate': overall_success_rate
        })

        print(f"[Firestore] ✅ Updated USER success_rate: {overall_success_rate:.2f}%")
        
        await browser.close()
        print(f"[Done] ✅ Finished {campaign_id} for User {user_id}")


async def main():
    # Loop all users and campaigns
    users = db.collection('users').stream()

    for user_doc in users:
        user_id = user_doc.id
        campaigns = user_doc.reference.collection('campaigns').stream()

        for campaign_doc in campaigns:
            campaign_id = campaign_doc.id
            data = campaign_doc.to_dict()

            if data.get("status") == "paused":
                print(f"⏸️ Skipping paused campaign: {campaign_id}")
                continue


            cookie_file = data.get('cookie_file')
            ig_account_name = data.get('ig_account_name')

            if not cookie_file or not ig_account_name:
                print(f"[Skip] Missing cookie or IG name for {campaign_id}")
                continue

            await process_campaign(user_id, campaign_id, cookie_file, ig_account_name)


if __name__ == "__main__":
    asyncio.run(main())
