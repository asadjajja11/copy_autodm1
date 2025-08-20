# autodm-pro/backend/main.py

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from IGDM_FINAL import router as campaign_router  # Import your campaign router
from insta_login import router as instagram_router
from firebase_admin import credentials, initialize_app
from apify_lead_gen import router as lead_scraper_router
from stripe_checkout import router as stripe_router
from stripe_webhook import router as webhook_router
import os
from dotenv import load_dotenv

# --- 🚀 FIX: Load environment variables from .env file FIRST ---
load_dotenv()

# --- Firebase Initialization ---
# IMPORTANT: You must have your Firebase service account key in the backend folder.
# 1. Go to your Firebase project -> Project Settings -> Service accounts
# 2. Click "Generate new private key" and download the JSON file.
# 3. Rename it to "serviceAccountKey.json" and place it in the 'autodm-pro/backend/' folder.

# Check if the key file exists
if not os.path.exists('firebase_admin.json'):
    raise FileNotFoundError("Firebase firebase_admin.json not found. Please download it from your Firebase project settings and place it in the backend directory.")

cred = credentials.Certificate("firebase_admin.json")
initialize_app(cred)

# --- FastAPI App Creation ---
app = FastAPI(
    title="AutoDM Pro API",
    description="Backend services for the AutoDM Pro application.",
    version="1.0.0"
)

# --- CORS Middleware ---
# This is CRITICAL for allowing your React frontend (on a different port)
# to communicate with this backend.
origins = [
    "http://localhost:5173",  # Default Vite dev server port
    "http://localhost:3000",  # Default Create React App port
    # Add your production frontend URL here later
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allows all headers
)

# --- Include Routers ---
# This line makes all the endpoints from your IGDM_FINAL.py file available.
app.include_router(campaign_router, prefix="/api", tags=["Campaigns"])
app.include_router(instagram_router, prefix="/api", tags=["Instagram"])
app.include_router(lead_scraper_router, prefix="/api", tags=["Leads"])
app.mount("/static", StaticFiles(directory="static"), name="static")
app.include_router(stripe_router, prefix="/api", tags=["Stripe"])
app.include_router(webhook_router, prefix="/api", tags=["Stripe Webhook"])

# --- Root Endpoint (for testing) ---
@app.get("/")
def read_root():
    return {"status": "AutoDM Pro API is running!"}