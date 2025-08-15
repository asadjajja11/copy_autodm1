import React from 'react';
import CampaignOverview from './CampaignOverview';

// 1. RECEIVE the new prop here
const Dashboard = ({ user, onSignOut, onConnectInstagram }) => {
  const getDisplayName = () => {
    return user?.displayName || user?.firstName || 'User';
  };

  return (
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

        {/* 2. PASS the prop down to CampaignOverview */}
        <CampaignOverview user={user} onConnectInstagram={onConnectInstagram} />
      </main>
    </div>
  );
};

export default Dashboard;