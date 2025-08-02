import React, { useState, useEffect } from 'react';
import { Mail, CheckCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button';

const EmailVerification = ({ email, onVerified, onBack }) => {
  const [isVerified, setIsVerified] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [countdown]);

  const handleResendEmail = async () => {
    setIsResending(true);
    setCanResend(false);
    setCountdown(60);
    
    // Simulate API call
    setTimeout(() => {
      setIsResending(false);
      console.log('Resending verification email to:', email);
    }, 1000);
  };

  const handleVerifyEmail = () => {
    // Simulate email verification
    setIsVerified(true);
    setTimeout(() => {
      onVerified();
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-card rounded-2xl shadow-2xl border border-border glass-effect fade-in">
        <div className="p-8 text-center">
          {!isVerified ? (
            <>
              {/* Email Icon */}
              <div className="mx-auto w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
                <Mail className="w-10 h-10 text-primary" />
              </div>

              {/* Header */}
              <h2 className="text-3xl font-bold gradient-text mb-4">
                Check Your Email
              </h2>
              <p className="text-muted-foreground mb-2">
                We've sent a verification link to:
              </p>
              <p className="text-foreground font-medium mb-8">
                {email}
              </p>

              {/* Instructions */}
              <div className="bg-muted/50 rounded-lg p-4 mb-6 text-left">
                <h3 className="font-semibold mb-2">Next steps:</h3>
                <ol className="text-sm text-muted-foreground space-y-1">
                  <li>1. Check your email inbox</li>
                  <li>2. Click the verification link</li>
                  <li>3. Return to this page</li>
                </ol>
              </div>

              {/* Action Buttons */}
              <div className="space-y-4">
                <Button
                  onClick={handleVerifyEmail}
                  className="w-full h-12 glow-effect"
                >
                  I've Verified My Email
                </Button>

                <Button
                  onClick={handleResendEmail}
                  disabled={!canResend || isResending}
                  variant="outline"
                  className="w-full h-12"
                >
                  {isResending ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : canResend ? (
                    'Resend Email'
                  ) : (
                    `Resend in ${countdown}s`
                  )}
                </Button>

                <Button
                  onClick={onBack}
                  variant="ghost"
                  className="w-full h-12"
                >
                  Back to Sign Up
                </Button>
              </div>

              {/* Help Text */}
              <p className="text-xs text-muted-foreground mt-6">
                Didn't receive the email? Check your spam folder or try resending.
              </p>
            </>
          ) : (
            <>
              {/* Success State */}
              <div className="mx-auto w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mb-6">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>

              <h2 className="text-3xl font-bold text-green-500 mb-4">
                Email Verified!
              </h2>
              <p className="text-muted-foreground mb-8">
                Your email has been successfully verified. Redirecting to dashboard...
              </p>

              <div className="w-full bg-muted rounded-full h-2">
                <div className="bg-primary h-2 rounded-full animate-pulse" style={{ width: '100%' }}></div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmailVerification;

