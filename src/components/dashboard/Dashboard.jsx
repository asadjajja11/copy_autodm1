import React from 'react';
import CampaignOverview from './CampaignOverview';

// 1. RECEIVE all the props from App.jsx here
const Dashboard = ({ user, userPlan, onUpgradePlan, onConnectInstagram }) => {
  
  const getDisplayName = () => {
    return user?.displayName || 'User';
  };

  return (
    // Your layout JSX is fine
    <div className="min-h-screen bg-background">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 fade-in">
          <h1 className="text-3xl font-bold mb-2">
            Welcome back, {getDisplayName()}! 👋
          </h1>
          <p className="text-muted-foreground">
            Here's what's happening with your Instagram DM campaigns today.
          </p>
        </div>

        {/* --- THIS IS THE FIX --- */}
        {/* 2. PASS all the props down to CampaignOverview */}
        <CampaignOverview
          user={user}
          userPlan={userPlan}
          onUpgradePlan={onUpgradePlan}
          onConnectInstagram={onConnectInstagram}
        />
      </main>
    </div>
  );
};

export default Dashboard;