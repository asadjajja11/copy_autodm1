import React, { useState } from 'react';
import { 
  Play, 
  CheckCircle, 
  ChevronDown, 
  ChevronUp, 
  Zap, 
  Target, 
  Shield,
  ArrowRight,
  MessageSquare,
  Users,
  TrendingUp
} from 'lucide-react';
import { Button } from '../ui/button';

const LandingPage = ({ onAuthClick }) => {
  const [expandedFaq, setExpandedFaq] = useState(null);

  const benefits = [
    {
      icon: <Zap className="w-8 h-8" />,
      title: "Lightning Fast Automation",
      description: "Send hundreds of personalized DMs in minutes, not hours. Our advanced automation saves you time while maintaining authenticity."
    },
    {
      icon: <Target className="w-8 h-8" />,
      title: "Precision Targeting",
      description: "Upload your contact lists and target specific audiences with personalized messages that convert better than generic outreach."
    },
    {
      icon: <Shield className="w-8 h-8" />,
      title: "Safe & Compliant",
      description: "Built with Instagram's guidelines in mind. Our smart rate limiting and human-like behavior keep your accounts safe."
    }
  ];

  const faqs = [
    {
      question: "How does AutoDM Pro work?",
      answer: "AutoDM Pro connects to your Instagram accounts and automates the process of sending direct messages. Simply upload your contact list, craft your message, and let our platform handle the rest while maintaining natural sending patterns."
    },
    {
      question: "Is it safe for my Instagram account?",
      answer: "Yes! We use advanced rate limiting and human-like behavior patterns to ensure your account stays safe. Our system respects Instagram's guidelines and includes built-in safety features."
    },
    {
      question: "Can I personalize messages for each contact?",
      answer: "Absolutely! You can use variables in your messages that will be automatically replaced with information from your contact list, making each message feel personal and authentic."
    },
    {
      question: "How many accounts can I connect?",
      answer: "You can connect multiple Instagram accounts to different campaigns, allowing you to manage outreach for multiple brands or clients from one dashboard."
    },
    {
      question: "What file formats do you support for contact lists?",
      answer: "We support CSV and Excel files. Simply upload your file and map the columns to specify which contains usernames and any personalization data."
    }
  ];

  const scrollToDemo = () => {
    document.getElementById('demo-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleFaq = (index) => {
    setExpandedFaq(expandedFaq === index ? null : index);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* App Bar */}
      <nav className="fixed top-0 left-0 right-0 z-40 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center">
              <div className="flex items-center space-x-2">

                <span className="text-xl font-bold gradient-text">AutoDM Pro</span>
              </div>
            </div>

            {/* Auth Buttons */}
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                onClick={() => onAuthClick('login')}
                className="glow-effect"
              >
                Login
              </Button>
              <Button 
                onClick={() => onAuthClick('signup')}
                className="glow-effect pulse-glow"
              >
                Sign Up
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center fade-in">
            <h1 className="text-5xl md:text-7xl font-bold mb-6">
              <span className="gradient-text">AutoDM Pro</span>
              <br />
              <span className="text-foreground">The #1 Instagram DM</span>
              <br />
              <span className="text-foreground">Automation Tool</span>
            </h1>
            
            <p className="text-xl md:text-2xl text-muted-foreground mb-8 max-w-3xl mx-auto">
              Scale your Instagram outreach with intelligent automation. Send personalized DMs 
              to hundreds of prospects while maintaining authentic engagement.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
              <Button 
                onClick={scrollToDemo}
                size="lg" 
                className="h-14 px-8 text-lg glow-effect pulse-glow"
              >
                Get Started Now
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
              
              <Button 
                onClick={scrollToDemo}
                variant="outline" 
                size="lg" 
                className="h-14 px-8 text-lg glow-effect"
              >
                <Play className="mr-2 w-5 h-5" />
                Watch Demo
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
              <div className="text-center slide-in-right">
                <div className="text-3xl font-bold text-primary mb-2">10,000+</div>
                <div className="text-muted-foreground">Messages Sent Daily</div>
              </div>
              <div className="text-center slide-in-right" style={{ animationDelay: '0.1s' }}>
                <div className="text-3xl font-bold text-accent mb-2">95%</div>
                <div className="text-muted-foreground">Delivery Success Rate</div>
              </div>
              <div className="text-center slide-in-right" style={{ animationDelay: '0.2s' }}>
                <div className="text-3xl font-bold text-primary mb-2">500+</div>
                <div className="text-muted-foreground">Happy Customers</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Demo Video Section */}
      <section id="demo-section" className="py-16 px-4 sm:px-6 lg:px-8 bg-muted/20">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12 fade-in">
            <h2 className="text-4xl font-bold mb-4">See AutoDM Pro in Action</h2>
            <p className="text-xl text-muted-foreground">
              Watch how easy it is to set up and run your first Instagram DM campaign
            </p>
          </div>

          <div className="relative max-w-4xl mx-auto">
            <div className="aspect-video bg-card rounded-2xl border border-border overflow-hidden glass-effect card-hover">
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-accent/20">
                <div className="text-center">
                  <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Play className="w-10 h-10 text-primary" />
                  </div>
                  <h3 className="text-2xl font-semibold mb-2">Demo Video</h3>
                  <p className="text-muted-foreground">Click to watch the full demo</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16 fade-in">
            <h2 className="text-4xl font-bold mb-4">Why Choose AutoDM Pro?</h2>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
              Built for marketers, entrepreneurs, and businesses who want to scale their 
              Instagram outreach without sacrificing quality or authenticity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {benefits.map((benefit, index) => (
              <div 
                key={index} 
                className="bg-card rounded-2xl p-8 border border-border glass-effect card-hover fade-in"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="text-primary mb-4">{benefit.icon}</div>
                <h3 className="text-xl font-semibold mb-4">{benefit.title}</h3>
                <p className="text-muted-foreground">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-muted/20">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12 fade-in">
            <h2 className="text-4xl font-bold mb-4">Frequently Asked Questions</h2>
            <p className="text-xl text-muted-foreground">
              Everything you need to know about AutoDM Pro
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div 
                key={index} 
                className="bg-card rounded-lg border border-border overflow-hidden fade-in"
                style={{ animationDelay: `${index * 0.05}s` }}
              >
                <button
                  onClick={() => toggleFaq(index)}
                  className="w-full px-6 py-4 text-left flex justify-between items-center hover:bg-muted/50 transition-colors"
                >
                  <span className="font-semibold">{faq.question}</span>
                  {expandedFaq === index ? (
                    <ChevronUp className="w-5 h-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                  )}
                </button>
                
                {expandedFaq === index && (
                  <div className="px-6 pb-4">
                    <p className="text-muted-foreground">{faq.answer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <div className="bg-gradient-to-r from-primary/20 to-accent/20 rounded-2xl p-12 border border-border glass-effect fade-in">
            <h2 className="text-4xl font-bold mb-4">Ready to Scale Your Instagram Outreach?</h2>
            <p className="text-xl text-muted-foreground mb-8">
              Join thousands of marketers who are already using AutoDM Pro to grow their business.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                onClick={() => onAuthClick('signup')}
                size="lg" 
                className="h-14 px-8 text-lg glow-effect pulse-glow"
              >
                Start Free Trial
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
              
              <Button 
                variant="outline" 
                size="lg" 
                className="h-14 px-8 text-lg glow-effect"
              >
                Schedule Demo
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 lg:px-8 border-t border-border">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center space-x-2 mb-4 md:mb-0">

              <span className="font-semibold">AutoDM Pro</span>
            </div>
            
            <div className="text-sm text-muted-foreground">
              © 2025 AutoDM Pro. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;

