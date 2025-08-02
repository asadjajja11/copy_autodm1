import stripe
import os
from fastapi import APIRouter, HTTPException, Request, Depends
from fastapi.responses import RedirectResponse
import firebase_admin
from firebase_admin import credentials, firestore
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
import logging

# Initialize Firebase Admin SDK
if not firebase_admin._apps:
    cred = credentials.Certificate("firebase_admin.json")
    firebase_admin.initialize_app(cred)

db = firestore.client()

# Configure Stripe
stripe.api_key = os.getenv("STRIPE_SECRET_KEY")

# Email configuration
# SMTP_SERVER = "smtp.gmail.com"
# SMTP_PORT = 587
# EMAIL_ADDRESS = os.getenv("EMAIL_ADDRESS")
# EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")

router = APIRouter()

# Plan configurations
PLANS = {
    "basic": {
        "name": "Growth Plan",
        "price_id": os.getenv("STRIPE_BASIC_PRICE_ID"),
        "dm_allowance": 1500,
        "lead_credits": 1000,
        "campaigns": 4,
        "price": 29
    },
    "pro": {
        "name": "Premium Plan",
        "price_id": os.getenv("STRIPE_PRO_PRICE_ID"),
        "dm_allowance": 5000,
        "lead_credits": 5000,
        "campaigns": 8,
        "price": 79
    }
}

def send_subscription_email(user_email: str, user_name: str, plan_name: str):
    """Send subscription confirmation email"""
    try:
        msg = MIMEMultipart()
        msg['From'] = EMAIL_ADDRESS
        msg['To'] = user_email
        msg['Subject'] = f"Welcome to AutoDM Pro - {plan_name}!"

        body = f"""
        Hi {user_name},

        Thank you for subscribing to the {plan_name}! 🎉

        Your subscription is now active and you have access to all the premium features.

        Plan Details:
        - Plan: {plan_name}
        - Monthly DMs: {PLANS[plan_name.lower().replace(' plan', '').replace('growth', 'basic').replace('premium', 'pro')]['dm_allowance']:,}
        - Lead Credits: {PLANS[plan_name.lower().replace(' plan', '').replace('growth', 'basic').replace('premium', 'pro')]['lead_credits']:,}
        - Campaigns: {PLANS[plan_name.lower().replace(' plan', '').replace('growth', 'basic').replace('premium', 'pro')]['campaigns']}

        You can now access your dashboard and start using all the premium features.

        If you have any questions, feel free to reach out to our support team.

        Best regards,
        The AutoDM Pro Team
        """

        msg.attach(MIMEText(body, 'plain'))

        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(EMAIL_ADDRESS, EMAIL_PASSWORD)
        text = msg.as_string()
        server.sendmail(EMAIL_ADDRESS, user_email, text)
        server.quit()

        logging.info(f"Subscription email sent to {user_email}")
    except Exception as e:
        logging.error(f"Failed to send email to {user_email}: {str(e)}")

@router.post("/create-checkout-session")
async def create_checkout_session(request: Request):
    """Create a Stripe Checkout session"""
    try:
        data = await request.json()
        plan = data.get("plan")
        user_id = data.get("user_id")
        
        if plan not in PLANS:
            raise HTTPException(status_code=400, detail="Invalid plan")
        
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID required")

        # Create Stripe checkout session
        checkout_session = stripe.checkout.Session.create(
            payment_method_types=['card'],
            line_items=[{
                'price': PLANS[plan]["price_id"],
                'quantity': 1,
            }],
            mode='subscription',
            success_url=f"{os.getenv('FRONTEND_URL')}/dashboard?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{os.getenv('FRONTEND_URL')}/pricing",
            metadata={
                'user_id': user_id,
                'plan': plan
            }
        )

        return {"checkout_url": checkout_session.url}

    except Exception as e:
        logging.error(f"Error creating checkout session: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/webhook")
async def stripe_webhook(request: Request):
    """Handle Stripe webhooks"""
    try:
        payload = await request.body()
        sig_header = request.headers.get('stripe-signature')
        endpoint_secret = os.getenv("STRIPE_WEBHOOK_SECRET")

        try:
            event = stripe.Webhook.construct_event(
                payload, sig_header, endpoint_secret
            )
        except ValueError as e:
            logging.error(f"Invalid payload: {e}")
            raise HTTPException(status_code=400, detail="Invalid payload")
        except stripe.error.SignatureVerificationError as e:
            logging.error(f"Invalid signature: {e}")
            raise HTTPException(status_code=400, detail="Invalid signature")

        # Handle the event
        if event['type'] == 'checkout.session.completed':
            session = event['data']['object']
            await handle_successful_payment(session)
        elif event['type'] == 'invoice.payment_succeeded':
            invoice = event['data']['object']
            await handle_subscription_renewal(invoice)
        elif event['type'] == 'customer.subscription.deleted':
            subscription = event['data']['object']
            await handle_subscription_cancellation(subscription)

        return {"status": "success"}

    except Exception as e:
        logging.error(f"Webhook error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

async def handle_successful_payment(session):
    """Handle successful payment and update Firestore"""
    try:
        user_id = session['metadata']['user_id']
        plan = session['metadata']['plan']
        
        # Get user document
        user_ref = db.collection('users').document(user_id)
        user_doc = user_ref.get()
        
        if not user_doc.exists:
            logging.error(f"User {user_id} not found")
            return

        user_data = user_doc.to_dict()
        
        # Update user plan in Firestore
        plan_config = PLANS[plan]
        update_data = {
            'plan': plan,
            'dm_allowance': plan_config['dm_allowance'],
            'lead_credits': plan_config['lead_credits'],
            'dms_sent_this_month': user_data.get('dms_sent_this_month', 0),
            'subscription_status': 'active',
            'subscription_id': session.get('subscription'),
            'updated_at': datetime.utcnow()
        }
        
        user_ref.update(update_data)
        
        # Send confirmation email
        user_email = user_data.get('email')
        user_name = user_data.get('displayName', 'User')
        plan_name = plan_config['name']
        
        if user_email:
            send_subscription_email(user_email, user_name, plan_name)
        
        logging.info(f"Successfully updated user {user_id} to {plan} plan")

    except Exception as e:
        logging.error(f"Error handling successful payment: {str(e)}")

async def handle_subscription_renewal(invoice):
    """Handle subscription renewal"""
    try:
        customer_id = invoice['customer']
        
        # Find user by customer ID
        users_ref = db.collection('users')
        query = users_ref.where('stripe_customer_id', '==', customer_id).limit(1)
        docs = query.stream()
        
        for doc in docs:
            user_ref = db.collection('users').document(doc.id)
            
            # Reset monthly usage
            user_ref.update({
                'dms_sent_this_month': 0,
                'updated_at': datetime.utcnow()
            })
            
            logging.info(f"Reset monthly usage for user {doc.id}")
            break

    except Exception as e:
        logging.error(f"Error handling subscription renewal: {str(e)}")

async def handle_subscription_cancellation(subscription):
    """Handle subscription cancellation"""
    try:
        customer_id = subscription['customer']
        
        # Find user by customer ID
        users_ref = db.collection('users')
        query = users_ref.where('stripe_customer_id', '==', customer_id).limit(1)
        docs = query.stream()
        
        for doc in docs:
            user_ref = db.collection('users').document(doc.id)
            
            # Downgrade to free plan
            user_ref.update({
                'plan': 'free',
                'dm_allowance': 100,
                'lead_credits': 100,
                'subscription_status': 'cancelled',
                'updated_at': datetime.utcnow()
            })
            
            logging.info(f"Downgraded user {doc.id} to free plan")
            break

    except Exception as e:
        logging.error(f"Error handling subscription cancellation: {str(e)}")

@router.get("/user-plan/{user_id}")
async def get_user_plan(user_id: str):
    """Get user's current plan and usage"""
    try:
        user_ref = db.collection('users').document(user_id)
        user_doc = user_ref.get()
        
        if not user_doc.exists:
            raise HTTPException(status_code=404, detail="User not found")
        
        user_data = user_doc.to_dict()
        
        return {
            "plan": user_data.get('plan', 'free'),
            "dm_allowance": user_data.get('dm_allowance', 100),
            "dms_sent_this_month": user_data.get('dms_sent_this_month', 0),
            "lead_credits": user_data.get('lead_credits', 100),
            "subscription_status": user_data.get('subscription_status', 'free')
        }

    except Exception as e:
        logging.error(f"Error getting user plan: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/update-usage")
async def update_usage(request: Request):
    """Update user usage (DMs sent, lead credits used)"""
    try:
        data = await request.json()
        user_id = data.get("user_id")
        usage_type = data.get("type")  # "dm" or "lead"
        amount = data.get("amount", 1)
        
        if not user_id or not usage_type:
            raise HTTPException(status_code=400, detail="Missing required fields")
        
        user_ref = db.collection('users').document(user_id)
        user_doc = user_ref.get()
        
        if not user_doc.exists:
            raise HTTPException(status_code=404, detail="User not found")
        
        user_data = user_doc.to_dict()
        
        if usage_type == "dm":
            current_usage = user_data.get('dms_sent_this_month', 0)
            user_ref.update({
                'dms_sent_this_month': current_usage + amount,
                'updated_at': datetime.utcnow()
            })
        elif usage_type == "lead":
            current_credits = user_data.get('lead_credits', 0)
            if current_credits < amount:
                raise HTTPException(status_code=400, detail="Insufficient lead credits")
            
            user_ref.update({
                'lead_credits': current_credits - amount,
                'updated_at': datetime.utcnow()
            })
        
        return {"status": "success"}

    except Exception as e:
        logging.error(f"Error updating usage: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

