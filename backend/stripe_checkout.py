# stripe_checkout.py

from fastapi import APIRouter, HTTPException, Request
import stripe
from plan_limits import STRIPE_PRICE_IDS

router = APIRouter()

# Set Stripe API Key
stripe.api_key = "sk_test_51RqxoqJqa8xPEqBMAKaEdbruNbEDaXUEfEwBO24ydlUdMakGawdumR1lvbS7TJSOX7k8UVqjpRgsEpTTyjz09t1O007tVwdcvN"  # Use secret key here (keep safe)

@router.post("/billing/create-checkout-session")
async def create_checkout_session(request: Request):
    data = await request.json()
    user_id = data.get("user_id")
    plan = data.get("plan")  # "basic" or "pro"

    if plan not in STRIPE_PRICE_IDS:
        raise HTTPException(status_code=400, detail="Invalid plan selected.")

    try:
        session = stripe.checkout.Session.create(
            # REPLACE IT WITH THIS
            success_url=f"http://localhost:5173/dashboard?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url="http://localhost:5173//cancel",
            payment_method_types=["card"],
            mode="subscription",
            line_items=[{
                "price": STRIPE_PRICE_IDS[plan],
                "quantity": 1
            }],
            metadata={"user_id": user_id, "plan": plan}
        )

        return {"checkout_url": session.url}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
