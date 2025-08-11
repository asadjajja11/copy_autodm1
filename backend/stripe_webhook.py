# stripe_webhook.py

from fastapi import APIRouter, Request, Header, HTTPException
import stripe
import firebase_admin
from firebase_admin import firestore
import os
from plan_limits import get_plan_limits

router = APIRouter()

# Your Stripe secret key
stripe.api_key = "sk_test_51RqxoqJqa8xPEqBMAKaEdbruNbEDaXUEfEwBO24ydlUdMakGawdumR1lvbS7TJSOX7k8UVqjpRgsEpTTyjz09t1O007tVwdcvN"

# Your webhook secret (from Stripe dashboard)
WEBHOOK_SECRET = "whsec_f9c367732fa1e54a32e819fdec854b5622d5f77cfa0bc920b6d3a8635f55777c" 

@router.post("/stripe/webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: str = Header(None)
):
    payload = await request.body()

    try:
        event = stripe.Webhook.construct_event(
            payload=payload,
            sig_header=stripe_signature,
            secret=WEBHOOK_SECRET
        )
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    if event['type'] == 'checkout.session.completed':
        session = event['data']['object']
        user_id = session['metadata'].get('user_id')
        plan = session['metadata'].get('plan')

        # Update user in Firestore
        db = firestore.client()
        user_ref = db.collection("users").document(user_id)

        plan_limits = get_plan_limits(plan)

        try:
            user_ref.update({
                "plan": plan,
                "dm_quota_used": 0,
                "credits_used": 0,
                "plan_started_at": firestore.SERVER_TIMESTAMP,
                "campaign_limit": plan_limits.get("campaign_limit"),
                "credits_per_month": plan_limits.get("credits_per_month"),
                "dms_per_month": plan_limits.get("dms_per_month")
            })
            print(f"[STRIPE] Plan '{plan}' activated for user {user_id}")
        except Exception as e:
            print(f"[ERROR] Firestore update failed: {e}")

    return {"status": "success"}
