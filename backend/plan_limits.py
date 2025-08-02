# utils/plan_limits.py

PLAN_LIMITS = {
    "free": {
        "dms_per_month": 100,
        "credits_per_month": 100,
        "campaign_limit": 1,
        "reset_enabled": False
    },
    "basic": {
        "dms_per_month": 1000,
        "credits_per_month": 1000,
        "campaign_limit": 2,
        "reset_enabled": True
    },
    "pro": {
        "dms_per_month": 5000,
        "credits_per_month": 5000,
        "campaign_limit": 5,
        "reset_enabled": True
    }
}

# plan_limits.py
STRIPE_PRICE_IDS = {
    "basic": "price_1Rqz3LJqa8xPEqBMLU3lhujw",
    "pro": "price_1Rqz3nJqa8xPEqBMx45nfMMm"
}


def get_plan_limits(plan: str):
    return PLAN_LIMITS.get(plan.lower(), PLAN_LIMITS["free"])
