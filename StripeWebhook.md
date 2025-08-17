# 🔌 Testing Stripe Webhooks Locally with Stripe CLI (macOS)

# 1. Install Stripe CLI
brew install stripe/stripe-cli/stripe
stripe --version

# 2. Log in to Stripe
stripe login
# (this opens a browser — log in with your Stripe account)

# 3. Forward Webhooks to FastAPI Backend
# Run this in VS Code terminal while FastAPI is running at http://localhost:8000
stripe listen --forward-to localhost:8000/api/stripe/webhook
# Copy the "Webhook signing secret" (looks like whsec_12345...)

# 4. Configure Webhook Secret in Backend
# Example (Python FastAPI):
# import stripe
# stripe.api_key = "your_stripe_secret_key"
# endpoint_secret = "whsec_12345..."

# 5. Trigger Test Events
stripe trigger payment_intent.succeeded
stripe trigger checkout.session.completed
stripe trigger invoice.payment_failed

# Note that you should be in backend directory and in virtual environment to follow these steps