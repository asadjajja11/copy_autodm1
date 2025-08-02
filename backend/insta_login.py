# In insta_login.py

from fastapi import APIRouter
from pydantic import BaseModel
from firebase_admin import firestore
from playwright.async_api import async_playwright
import json
import os

router = APIRouter()

class ConnectInput(BaseModel):
    user_id: str
    campaign_id: str

@router.post("/instagram/connect")
async def connect_to_instagram(data: ConnectInput):
    user_id = data.user_id
    campaign_id = data.campaign_id
    cookies_path = f"cookies/{user_id}_{campaign_id}.json"
    os.makedirs("cookies", exist_ok=True)

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=False)
            context = await browser.new_context()
            page = await context.new_page()

            await page.goto("https://www.instagram.com/accounts/login/")
            print("🔐 Please log in manually.")
            
            # Wait for login to complete by looking for the 'Home' icon
            await page.wait_for_selector('svg[aria-label="Home"]', timeout=300_000)
            print("✔️ Login successful. Saving cookies...")
            
            await context.storage_state(path=cookies_path)
            await browser.close()

        with open(cookies_path, "r") as f:
            cookies_data = json.load(f)

        # THE ONLY JOB IS TO SAVE THE COOKIE FILE
        db = firestore.client()
        campaign_ref = db.collection("users").document(user_id).collection("campaigns").document(campaign_id)
        campaign_ref.set({
            "cookie_file": cookies_path
        }, merge=True)

        print("✅ Cookies saved to Firestore.")
        return {"status": "success", "message": "Instagram cookies saved successfully."}

    except Exception as e:
        print(f"❌ Error during connection: {str(e)}")
        return {"status": "error", "message": f"An error occurred: {str(e)}"}