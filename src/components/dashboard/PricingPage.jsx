import React, { useState } from 'react';
import { Check, Zap, Crown, Users, MessageCircle, BarChart3, Shield, ArrowLeft } from 'lucide-react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '../../lib/firebase';

const PricingPage = ({ onBack }) => {
  const [user] = useAuthState(auth);
  const [loading, setLoading] = useState(null);

  const plans = [
    {
      id: 'free',
      name: 'Free',
      price: 0,
      period: 'forever',
      description: 'Perfect for getting started',
      icon: Users,
      color: 'from-gray-500 to-gray-600',
      features: [
        '1 Campaign',
        '100 DMs (one-time)',
        '100 Lead Credits (one-time)',
        'Community Support',
        'Shared, slower proxies'
      ],
      limitations: [
        'Limited automation features',
        'Basic analytics only',
        'No priority support'
      ],
      current: true
    },
    {
      id: 'basic',
      name: 'Growth Plan',
      price: 29,
      period: 'month',
      description: 'Scale your outreach efforts',
      icon: Zap,
      color: 'from-blue-500 to-blue-600',
      popular: true,
      features: [
        '4 Campaigns',
        '1,500 DMs/month',
        '1,000 Lead Credits/month',
        'Standard Email Support',
        'Standard, faster proxies',
        'Advanced Analytics',
        'Campaign Templates',
        'Auto-follow up sequences'
      ],
      limitations: []
    },
    {
      id: 'pro',
      name: 'Premium Plan',
      price: 79,
      period: 'month',
      description: 'For serious growth hackers',
      icon: Crown,
      color: 'from-purple-500 to-purple-600',
      features: [
        '8 Campaigns',
        '5,000 DMs/month',
        '5,000 Lead Credits/month',
        'Priority Support',
        'Premium, dedicated proxies',
        'Advanced Analytics & Insights',
        'Custom Campaign Templates',
        'Advanced Automation',
        'A/B Testing',
        'White-label options'
      ],
      limitations: []
    }
  ];

  const handleChoosePlan = async (planId) => {
    if (planId === 'free') {
      return; // Free plan is already active
    }

    if (!user) {
      alert('Please log in to subscribe to a plan');
      return;
    }

    setLoading(planId);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/billing/create-checkout-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          plan: planId,
          user_id: user.uid
        })
      });

      if (!response.ok) {
        throw new Error('Failed to create checkout session');
      }

      const data = await response.json();
      window.location.href = data.checkout_url;

    } catch (error) {
      console.error('Error creating checkout session:', error);
      alert('Failed to start checkout process. Please try again.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Header */}
      <div className="container mx-auto px-4 py-8">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            Choose Your Plan
          </h1>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Scale your Instagram outreach with our powerful automation tools. 
            Start free and upgrade as you grow.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan) => {
            const IconComponent = plan.icon;
            return (
              <div
                key={plan.id}
                className={`relative bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 border transition-all duration-300 hover:scale-105 hover:shadow-2xl ${
                  plan.popular 
                    ? 'border-blue-500 shadow-blue-500/20 shadow-xl' 
                    : 'border-slate-700 hover:border-slate-600'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-4 py-2 rounded-full text-sm font-semibold">
                      Most Popular
                    </span>
                  </div>
                )}

                {/* Plan Header */}
                <div className="text-center mb-8">
                  <div className={`w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r ${plan.color} flex items-center justify-center`}>
                    <IconComponent className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>
                  <p className="text-gray-400 mb-4">{plan.description}</p>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-4xl font-bold">${plan.price}</span>
                    <span className="text-gray-400">/{plan.period}</span>
                  </div>
                </div>

                {/* Features */}
                <div className="space-y-4 mb-8">
                  {plan.features.map((feature, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <Check className="w-5 h-5 text-green-400 flex-shrink-0" />
                      <span className="text-gray-300">{feature}</span>
                    </div>
                  ))}
                </div>

                {/* CTA Button */}
                <button
                  onClick={() => handleChoosePlan(plan.id)}
                  disabled={loading === plan.id || plan.current}
                  className={`w-full py-4 rounded-xl font-semibold transition-all duration-300 ${
                    plan.current
                      ? 'bg-gray-600 text-gray-300 cursor-not-allowed'
                      : plan.popular
                      ? 'bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white shadow-lg hover:shadow-xl'
                      : 'bg-slate-700 hover:bg-slate-600 text-white'
                  }`}
                >
                  {loading === plan.id ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Processing...
                    </div>
                  ) : plan.current ? (
                    'Current Plan'
                  ) : (
                    'Choose Plan'
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Features Comparison */}
        <div className="mt-20 max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Feature Comparison</h2>
          <div className="bg-slate-800/30 backdrop-blur-sm rounded-2xl p-8 border border-slate-700">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="text-center">
                <MessageCircle className="w-12 h-12 text-blue-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold mb-2">Smart Messaging</h3>
                <p className="text-gray-400">
                  Automated DM sequences with personalization and smart timing
                </p>
              </div>
              <div className="text-center">
                <BarChart3 className="w-12 h-12 text-green-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold mb-2">Advanced Analytics</h3>
                <p className="text-gray-400">
                  Track performance, engagement rates, and ROI across all campaigns
                </p>
              </div>
              <div className="text-center">
                <Shield className="w-12 h-12 text-purple-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold mb-2">Safe & Compliant</h3>
                <p className="text-gray-400">
                  Built-in safety features and Instagram compliance to protect your account
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="mt-20 max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Frequently Asked Questions</h2>
          <div className="space-y-6">
            <div className="bg-slate-800/30 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
              <h3 className="text-xl font-semibold mb-3">Can I change my plan anytime?</h3>
              <p className="text-gray-400">
                Yes, you can upgrade or downgrade your plan at any time. Changes will be reflected in your next billing cycle.
              </p>
            </div>
            <div className="bg-slate-800/30 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
              <h3 className="text-xl font-semibold mb-3">What happens if I exceed my limits?</h3>
              <p className="text-gray-400">
                Your campaigns will be paused until the next billing cycle or you can upgrade to a higher plan for immediate access.
              </p>
            </div>
            <div className="bg-slate-800/30 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
              <h3 className="text-xl font-semibold mb-3">Is my Instagram account safe?</h3>
              <p className="text-gray-400">
                Absolutely. We use advanced safety measures, smart delays, and proxy rotation to ensure your account stays safe and compliant.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PricingPage;

