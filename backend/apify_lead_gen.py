from fastapi import APIRouter, Query, BackgroundTasks
from pydantic import BaseModel
import os
import time
import pandas as pd
from uuid import uuid4
import requests
from datetime import datetime
from firebase_admin import firestore
from plan_limits import get_plan_limits
 

router = APIRouter()

# --- Apify Configuration ---
APIFY_API_TOKEN = "apify_api_xF2bGGfyR7jxet0s2oTbw3aTVlj37v3HJTEL" # Replace with your actual token
APIFY_ACTOR_ID = "apify~instagram-scraper"

# --- In-memory Job Store (for simplicity) ---
jobs = {}

class Job(BaseModel):
    status: str
    progress: int
    result: dict | None = None
    message: str

# --- The Actual Scraping Logic (to be run in the background) ---
def long_running_scrape_task(job_id: str, search_query: str, search_limit: int, user_id: str):
    print(f"Starting background job {job_id} for query '{search_query}'")
    
    def update_job_status(status: str, message: str, progress: int = None):
        if progress is not None:
            jobs[job_id]["progress"] = progress
        jobs[job_id]["status"] = status
        jobs[job_id]["message"] = message
    
    # 🔒 Quota Check
    try:
        db = firestore.client()
        user_ref = db.collection("users").document(user_id)
        user_data = user_ref.get().to_dict()

        if not user_data:
            raise Exception("User not found for quota check.")

        user_plan = user_data.get("plan", "free")
        used_credits = user_data.get("credits_used", 0)
        plan_config = get_plan_limits(user_plan)
        allowed_credits = plan_config["credits_per_month"]

        if used_credits >= allowed_credits:
            raise Exception(f"❌ Credit quota exceeded: {used_credits}/{allowed_credits}")
    except Exception as quota_err:
        update_job_status("failed", f"Quota check failed: {quota_err}", 100)
        return

    try:
        # Step 1: Start the Apify run
        update_job_status("running", "Starting Apify scraper...", 10)
        run_url = f"https://api.apify.com/v2/acts/{APIFY_ACTOR_ID}/runs?token={APIFY_API_TOKEN}"
        headers = {"Content-Type": "application/json"}
        payload = {"search": search_query, "searchType": "user", "searchLimit": search_limit, "resultsType": "details"}
        response = requests.post(run_url, headers=headers, json=payload)
        response.raise_for_status()
        run_id = response.json()["data"]["id"]
        
        # Step 2: Poll Apify for completion
        update_job_status("running", "Scraper is running on Apify. Waiting for results...", 30)
        status_url = f"https://api.apify.com/v2/actor-runs/{run_id}?token={APIFY_API_TOKEN}"
        while True:
            response = requests.get(status_url)
            response.raise_for_status()
            status = response.json()["data"]["status"]
            if status == "SUCCEEDED": break
            if status in ["FAILED", "ABORTED", "TIMED-OUT"]: raise RuntimeError(f"Apify run failed with status: {status}")
            time.sleep(10)

        # Step 3: Fetch results
        update_job_status("running", "Fetching results from Apify...", 70)
        results_url = f"https://api.apify.com/v2/actor-runs/{run_id}/dataset/items?token={APIFY_API_TOKEN}"
        response = requests.get(results_url)
        response.raise_for_status()
        leads_data = response.json()
        if not leads_data: raise ValueError("No leads were found.")
        
        # --- THIS IS THE UPDATED DATA PROCESSING SECTION ---
        update_job_status("running", "Processing and saving leads...", 90)
        
        filtered_leads = []
        for lead in leads_data:
            filtered_leads.append({
                "username": lead.get("username", ""),
                "fullName": lead.get("fullName", ""),
                "bio": lead.get("biography", ""),
                "followers": lead.get("followersCount", 0),
                "follow": lead.get("followsCount", 0),
                "verified": "Verified" if lead.get("isVerified") else "Not Verified",
                "category": lead.get("categoryName", ""),
                "highlightReelCount": lead.get("highlightReelCount", 0),
                "igtvVideoCount": lead.get("igtvVideoCount", 0),
                "instagram_url": f"https://www.instagram.com/{lead.get('username', '')}/" if lead.get('username') else "",
                "isBusinessAccount": lead.get("isBusinessAccount", False),
                "joinedRecently": lead.get("isJoinedRecently", False),
                "externalUrl": lead.get("externalUrl", "")
            })
        # --- END OF UPDATED SECTION ---
        
        df = pd.DataFrame(filtered_leads)
        output_dir = "static"
        os.makedirs(output_dir, exist_ok=True)
        # Create a safe query string for the filename
        safe_query = search_query.strip().lower().replace(" ", "_")
        # Create a clean, readable timestamp string
        timestamp = datetime.now().strftime("%Y-%m-%d_%H%M%S")
        # Combine them for the final filename
        filename = f"{safe_query}_leads.csv"
        output_path = os.path.join(output_dir, filename)
        df.to_csv(output_path, index=False)
        
        update_job_status("completed", "Leads generated successfully!", 100)
        jobs[job_id]["result"] = {
            "file_path": output_path,
            "lead_count": len(filtered_leads)
        }
        print(f"Job {job_id} completed successfully.")
        
        # ✅ Update user's credit usage
        try:
            user_ref.update({
                "credits_used": firestore.Increment(len(filtered_leads))
            })
            print(f"[QUOTA] Updated credits_used (+{len(filtered_leads)}) for {user_id}")
        except Exception as e:
            print(f"[ERROR] Failed to update credits_used: {e}")


    except Exception as e:
        error_message = f"Job failed: {str(e)}"
        print(error_message)
        update_job_status("failed", error_message, 100)

class ScrapeRequest(BaseModel):
    search_query: str
    search_limit: int
    user_id: str


# --- THIS IS THE CORRECTED ENDPOINT ---
@router.post("/scrape-leads/start")
def start_scrape_leads(
    request: ScrapeRequest, # <-- This is now the ONLY source of data
    background_tasks: BackgroundTasks
):
    job_id = str(uuid4())
    jobs[job_id] = {"status": "queued", "progress": 0, "message": "Job is queued.", "result": None}
    
    # Use the data from the request object, which comes from the body
    background_tasks.add_task(
        long_running_scrape_task, 
        job_id, 
        request.search_query, 
        request.search_limit, 
        request.user_id
    )
    
    return {"status": "success", "job_id": job_id}

@router.get("/scrape-leads/status/{job_id}", response_model=Job)
def get_scrape_status(job_id: str):
    job = jobs.get(job_id)
    if not job:
        return {"status": "not_found", "progress": 0, "message": "Job ID not found.", "result": None}
    return job