import React, { useState, useEffect } from 'react';
import './App.css';
import LandingPage from './components/landing/LandingPage';
import AuthModal from './components/auth/AuthModal';
import EmailVerification from './components/auth/EmailVerification';
import Dashboard from './components/dashboard/Dashboard';
import LeadGeneration from './components/dashboard/LeadGeneration';
import ProfileModal from './components/dashboard/ProfileModal';
import PricingPage from './components/dashboard/PricingPage';
import Sidebar from './components/dashboard/Sidebar';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
// import InstagramLogin from './components/dashboard/InstagramLogin';
function App() {
  const [currentView, setCurrentView] = useState('landing'); // 'landing', 'dashboard', 'email-verification'
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'lead-generation', 'profile'
  // const [pendingInstagramCampaignId, setPendingInstagramCampaignId] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [userPlan, setUserPlan] = useState(null);

  // Apply dark theme on mount
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);
  // In App.jsx, after the first useEffect

  // This new listener activates when a user logs in and fetches their plan data in real-time.
  useEffect(() => {
    // If there's no user, there's nothing to listen to.
    if (!user) {
      setUserPlan(null); // Clear plan data on logout
      return;
    }

    // Create a reference to the logged-in user's document
    const userDocRef = doc(db, 'users', user.uid);

    // Set up the real-time listener
    const unsubscribe = onSnapshot(userDocRef, (doc) => {
      if (doc.exists()) {
        const userData = doc.data();
        console.log("Live user data from Firestore:", userData); // For debugging

        // Update the userPlan state with the data from Firestore
        setUserPlan({
          plan: userData.plan || 'free',
          dm_allowance: userData.dm_allowance || 100,
          dms_sent_this_month: userData.dms_sent_this_month || 0,
          lead_credits: userData.lead_credits || 100,
          credits_used: userData.credits_used || 0
        });
      } else {
        // This can happen briefly if the backend hasn't created the doc yet.
        console.log("User document not yet found, waiting for creation...");
        setUserPlan(null); // Or set a default free plan state
      }
    });

    // This function is called when the user logs out to stop listening
    return () => unsubscribe();
  }, [user]); // The key: this effect re-runs whenever the `user` object changes
  // Firebase auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Check if email is verified
        if (!firebaseUser.emailVerified && !firebaseUser.providerData.some(p => p.providerId === 'google.com')) {
          setPendingVerificationEmail(firebaseUser.email);
          setCurrentView('email-verification');
          setUser(null);
        } else {
          // Create/update user document in Firestore
          try {
            await setDoc(doc(db, 'users', firebaseUser.uid), {
              email: firebaseUser.email,
              displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
              photoURL: firebaseUser.photoURL,
              lastActive: serverTimestamp()
            }, { merge: true });
          } catch (error) {
            console.error("Error updating user document:", error);
          }

          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
            photoURL: firebaseUser.photoURL
          });
          setCurrentView('dashboard');
        }
      } else {
        setUser(null);
        setCurrentView('landing');
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleAuthClick = (mode) => {
    setAuthMode(mode);
    setShowAuthModal(true);
  };

  const handleAuthSuccess = (needsVerification = false, email = '') => {
    if (needsVerification) {
      setPendingVerificationEmail(email);
      setCurrentView('email-verification');
    }
    setShowAuthModal(false);
  };

  const handleEmailVerified = () => {
    // Firebase auth state listener will handle the user update
    // Just refresh the current user
    if (auth.currentUser) {
      auth.currentUser.reload();
    }
  };


  const handleUpgradePlan = () => {
    setCurrentView('pricing');
  };

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };
  // const handleConnectInstagramRequest = (campaignId) => {
  //   setPendingInstagramCampaignId(campaignId);
  //   setCurrentView('instagram-login'); // Switch to the new view
  // };
  // In App.jsx, after your handleSignOut function

  const handleConnectInstagram = async (campaignId) => {
    if (!user) {
      alert("You must be logged in to connect an account.");
      return;
    }

    // Find the specific campaign to show its name in the alert
    // This requires passing `campaigns` to App, which is complex.
    // Let's keep it simple.
    alert("A new browser window will open for you to log into Instagram. Please complete the login and any 2FA checks there.");

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/instagram/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.uid,
          campaign_id: campaignId
        }),
      });

      const result = await response.json();
      if (!response.ok || result.status !== 'success') {
        throw new Error(result.message || "Failed to connect to Instagram.");
      }

      alert("Successfully connected Instagram account! The dashboard will update shortly.");
      // The onSnapshot listener will handle the UI update automatically.

    } catch (error) {
      alert(`Connection Error: ${error.message}`);
    }
  };
  const handleBackToSignup = () => {
    setCurrentView('landing');
    setAuthMode('signup');
    setShowAuthModal(true);
  };

  const handleTabChange = (tab) => {
    if (tab === 'profile') {
      setShowProfileModal(true);
    } else if (tab === 'pricing') {
      setCurrentView('pricing'); // Go to the pricing page
    } else {
      setActiveTab(tab);
    }
  };

  const renderMainContent = () => {
    const propsToPass = {
      user: user,
      userPlan: userPlan,
      onUpgradePlan: handleUpgradePlan,
      onConnectInstagram: handleConnectInstagram
    };

    switch (activeTab) {
      case 'dashboard':
        return <Dashboard {...propsToPass} onSignOut={handleSignOut} />;
      case 'lead-generation':
        return <LeadGeneration {...propsToPass} />;
      default:
        return <Dashboard {...propsToPass} onSignOut={handleSignOut} />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      {currentView === 'landing' && (
        <LandingPage onAuthClick={handleAuthClick} onPricingClick={handleUpgradePlan} />
      )}

      {currentView === 'email-verification' && (
        <EmailVerification
          email={pendingVerificationEmail}
          onVerified={handleEmailVerified}
          onBack={handleBackToSignup}
        />
      )}

      {/* This new block will render the pricing page */}
      {currentView === 'pricing' && (
        <PricingPage onBack={handleBackToDashboard} />
      )}

      {/* {currentView === 'instagram-login' && (
        <InstagramLogin
          campaignId={pendingInstagramCampaignId}
          onSuccess={() => setCurrentView('dashboard')} // Go back on success
          onBack={() => setCurrentView('dashboard')}    // Go back if user clicks "Back"
        />
      )} */}

      {currentView === 'dashboard' && (
        <div className="min-h-screen bg-background flex">
          <Sidebar
            activeTab={activeTab}
            onTabChange={handleTabChange}
            user={user}
            onSignOut={handleSignOut}
            onUpgradePlan={handleUpgradePlan}
            userPlan={userPlan}
          />
          <div className="flex-1 overflow-hidden">
            {renderMainContent()}
          </div>
        </div>
      )}

      {showAuthModal && (
        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          initialMode={authMode}
          onAuthSuccess={handleAuthSuccess}
          onBackToHome={() => {
            setShowAuthModal(false);
            setCurrentView('landing');
          }}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          user={user}
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </div>
  );
}

export default App;
