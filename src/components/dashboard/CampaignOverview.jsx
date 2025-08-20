import React, { useState, useEffect } from 'react';
import {
  Plus,
  MessageSquare,
  Send,
  Activity,
  AlertCircle,
  CheckCircle
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import { Button } from '../ui/button';
import CampaignCard from './CampaignCard';
import CreateCampaignModal from './CreateCampaignModal';
import { auth, db } from '../../lib/firebase';
import { collection, query, onSnapshot, doc, deleteDoc, updateDoc, where, getCountFromServer } from 'firebase/firestore';
import { useAuthState } from 'react-firebase-hooks/auth';


const CampaignOverview = ({ userPlan, onUpgradePlan, onRefreshPlan, onConnectInstagram }) => {
  const [user, loading, error] = useAuthState(auth);
  const [campaigns, setCampaigns] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [campaignToDelete, setCampaignToDelete] = useState(null);
  const [connectingCampaignId, setConnectingCampaignId] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [alertDialog, setAlertDialog] = useState({ open: false, title: '', message: '', onConfirm: null });
  const [showInstagramDialog, setShowInstagramDialog] = useState(false);
  const [pendingInstagramCampaignId, setPendingInstagramCampaignId] = useState(null);

  const totalSent = campaigns.reduce((sum, c) => sum + (c.total_sent || 0), 0);
  const totalReplies = campaigns.reduce((sum, c) => sum + (c.total_replies || 0), 0);
  const responseRate = totalSent > 0 ? (totalReplies / totalSent) * 100 : 0;
  const successRate = userProfile?.success_rate || 0;

  const stats = [
    {
      title: "Active Campaigns",
      value: campaigns.filter(c => c.status === 'active').length,
      icon: <Activity className="w-6 h-6" />,
      color: "text-primary",
      bgColor: "bg-primary/10"
    },
    {
      title: "Response Rate",
      value: `${responseRate.toFixed(1)}%`,
      icon: <MessageSquare className="w-6 h-6" />,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10"
    },
    {
      title: "Success Rate",
      value: `${successRate.toFixed(1)}%`,
      icon: <CheckCircle className="w-6 h-6" />,
      color: "text-green-500",
      bgColor: "bg-green-500/10"
    },
    {
      title: "Total Messages Sent",
      value: totalSent.toLocaleString(),
      icon: <Send className="w-6 h-6" />,
      color: "text-accent",
      bgColor: "bg-accent/10"
    }
  ];


  // --- ADD THIS HELPER FUNCTION ---
  const getPlanLimits = () => {
    const plan = userPlan?.plan || 'free';
    switch (plan) {
      case 'basic':
        return { campaigns: 2, dms: 1000, name: 'Basic Plan' }; // Values from your plan_limits.py
      case 'pro':
        return { campaigns: 5, dms: 5000, name: 'Pro Plan' };
      default: // 'free'
        return { campaigns: 1, dms: 100, name: 'Free Plan' };
    }
  };

  const planLimits = getPlanLimits();
  useEffect(() => {
    if (!user) {
      setCampaigns([]);
      setCampaignsLoading(false);
      return;
    }

    // This is the reference to the main campaign collection
    const q = query(collection(db, 'users', user.uid, 'campaigns'));

    // The onSnapshot listener is our real-time connection
    const unsubscribe = onSnapshot(q, async (querySnapshot) => {
      setCampaignsLoading(true); // Set loading to true while we fetch sub-collections

      // First, get the main data for all campaigns from the snapshot
      const campaignsFromDb = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // --- THIS IS THE FIX ---
      // Now, for each campaign we just received, fetch its latest broken count.
      // This runs EVERY time a campaign is updated, added, or deleted.
      const campaignsWithLiveCounts = await Promise.all(
        campaignsFromDb.map(async (campaign) => {
          try {
            const brokenLeadsQuery = query(
              collection(db, 'users', user.uid, 'campaigns', campaign.id, 'leads'),
              where("status", "==", "broken")
            );
            const brokenSnapshot = await getCountFromServer(brokenLeadsQuery);

            // Return the campaign with the fresh, up-to-date broken count
            return {
              ...campaign,
              total_broken: brokenSnapshot.data().count
            };
          } catch (countError) {
            console.error(`Could not fetch broken count for campaign ${campaign.id}:`, countError);
            // Return the campaign with a default broken count on error
            return { ...campaign, total_broken: 0 };
          }
        })
      );
      // --- END OF FIX ---

      // Update the state with the complete, fully up-to-date data
      setCampaigns(campaignsWithLiveCounts);
      setCampaignsLoading(false);

    }, (error) => {
      console.error("Error fetching campaigns:", error);
      setCampaignsLoading(false);
    });

    return () => unsubscribe(); // Cleanup the listener
  }, [user]); // This useEffect still only needs to re-run if the user changes

  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      return;
    }

    const userDocRef = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(userDocRef, (doc) => {
      setUserProfile(doc.exists() ? doc.data() : null);
    });

    return () => unsubscribe();
  }, [user]);

  const handleToggleStatus = async (campaignId, currentStatus) => {
    if (!user) return;

    const newStatus = currentStatus === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(db, 'users', user.uid, 'campaigns', campaignId), { status: newStatus });
    } catch (error) {
      console.error("Error updating campaign status:", error);
      setAlertDialog({
        open: true,
        title: "Update Failed",
        message: "Failed to update campaign status.",
        onConfirm: null
      });
    }
  };

  const handleCreateCampaignClick = () => {
    const canCreate = campaigns.length < planLimits.campaigns;

    if (canCreate) {
      setShowCreateModal(true);
    } else {
      // Show the alert dialog if the user is at their limit
      setAlertDialog({
        open: true,
        title: "Campaign Limit Reached",
        message: `Your "${planLimits.name}" only allows for ${planLimits.campaigns} campaign(s). Please upgrade to create more.`,
        onConfirm: onUpgradePlan // This will be the action for an "Upgrade" button
      });
    }
  };
  const handleCreateCampaign = () => {
    setShowCreateModal(false);
  };

  const handleDeleteCampaign = (campaignId) => {
    const campaign = campaigns.find(c => c.id === campaignId);
    if (campaign) {
      setCampaignToDelete(campaign);
      setIsDeleteDialogOpen(true);
    } else {
      console.error("Could not find campaign to delete.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!campaignToDelete || !user) return;

    const originalCampaigns = [...campaigns];
    setCampaigns(campaigns.filter(c => c.id !== campaignToDelete.id));
    setIsDeleteDialogOpen(false);

    try {
      await deleteDoc(doc(db, 'users', user.uid, 'campaigns', campaignToDelete.id));
    } catch (error) {
      console.error("Firestore delete failed:", error);
      setCampaigns(originalCampaigns);
      setAlertDialog({
        open: true,
        title: "Deletion Error",
        message: "Could not delete the campaign.",
        onConfirm: null
      });
    } finally {
      setCampaignToDelete(null);
    }
  };

  // const handleConnectInstagram = async (campaignId) => {
  //   if (!user) {
  //     alert("Error: You must be logged in.");
  //     return;
  //   }

  //   setConnectingCampaignId(campaignId);
  //   alert("A new browser window will open for you to log into Instagram. Please complete the login there.");

  //   try {
  //     // This body is now simpler, as the backend doesn't need username/password
  //     const response = await fetch(`${import.meta.env.VITE_API_URL}/api/instagram/connect`, {
  //       method: 'POST',
  //       headers: { 'Content-Type': 'application/json' },
  //       body: JSON.stringify({
  //         user_id: user.uid,
  //         campaign_id: campaignId,
  //       }),
  //     });

  //     const result = await response.json();
  //     if (!response.ok || result.status !== 'success') {
  //       throw new Error(result.message || "Failed to connect to Instagram.");
  //     }

  //     alert(`Successfully connected Instagram account!`);
  //     // The onSnapshot listener will handle the UI update automatically.

  //   } catch (error) {
  //     alert(`Connection Error: ${error.message}`);
  //   } finally {
  //     setConnectingCampaignId(null);
  //   }
  // };
  // const confirmInstagramConnect = async () => {
  //   if (!user || !pendingInstagramCampaignId) {
  //     setShowInstagramDialog(false);
  //     return;
  //   }

  //   const campaignId = pendingInstagramCampaignId;
  //   setConnectingCampaignId(campaignId);
  //   setShowInstagramDialog(false);

  //   try {
  //     const response = await fetch(`${import.meta.env.VITE_API_URL}/api/instagram/connect`, {
  //       method: 'POST',
  //       headers: { 'Content-Type': 'application/json' },
  //       body: JSON.stringify({
  //         user_id: user.uid,
  //         campaign_id: campaignId,
  //       }),
  //     });

  //     const result = await response.json();

  //     if (!response.ok || result.status !== 'success') {
  //       throw new Error(result.message || "Failed to connect to Instagram.");
  //     }

  //     alert(`Successfully connected Instagram account: ${result.username}`);
  //   } catch (error) {
  //     alert(`Connection Error: ${error.message}`);
  //   } finally {
  //     setConnectingCampaignId(null);
  //     setPendingInstagramCampaignId(null);
  //   }
  // };


  const canCreateCampaign = campaigns.length < 4;

  return (
    <div className="space-y-8">
      {/* Stats Grid - Only 2 cards now */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {stats.map((stat, index) => (
          <div
            key={index}
            className="bg-card rounded-xl p-6 border border-border glass-effect card-hover fade-in"
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">{stat.title}</p>
                <p className="text-2xl font-bold">
                  {campaignsLoading ? "..." : stat.value}
                </p>
              </div>
              <div className={`p-3 rounded-lg ${stat.bgColor} ${stat.color}`}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Campaigns Section */}
      <div className="bg-card rounded-xl border border-border glass-effect">
        <div className="p-6 border-b border-border">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold mb-2">Your Campaigns</h2>
              <p className="text-muted-foreground">
                Manage your campaigns ({campaigns.length}/{planLimits.campaigns} used)
              </p>
            </div>

            <Button
              onClick={handleCreateCampaignClick} // <-- Use your handler function
              // We no longer need the 'disabled' prop here, the handler will manage it.
              className="glow-effect pulse-glow"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Campaign
            </Button>
          </div>

          {/* {!canCreateCampaign && (
            <div className="mt-4 p-4 bg-muted/50 rounded-lg border border-border">
              <div className="flex items-center space-x-2 text-muted-foreground">
                <AlertCircle className="w-4 h-4" />
                <span className="text-sm">
                  You've reached the maximum campaigns. Delete a campaign to create a new one.
                </span>
              </div>
            </div>
          )} */}
        </div>

        <div className="p-6">
          {campaigns.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No campaigns added yet</h3>
              <p className="text-muted-foreground mb-6">
                Create your first campaign to start automating your Instagram DMs
              </p>
              <Button
                onClick={() => setShowCreateModal(true)}
                className="glow-effect"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Campaign
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {campaigns.map((campaign, index) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  onDelete={handleDeleteCampaign}
                  onToggleStatus={handleToggleStatus}
                  onConnectInstagram={onConnectInstagram}
                  animationDelay={index * 0.1}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {showCreateModal && (
        <CreateCampaignModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateCampaign}
          user={user}
          userPlan={userPlan} // <-- THE FIX: Pass the live plan data
          onUpgradePlan={onUpgradePlan} // <-- Pass the upgrade handler
        />
      )}

      {/* Confirm Delete Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              <span className="font-semibold text-white"> "{campaignToDelete?.name}" </span>
              campaign and all of its associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCampaignToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Generic Alert Dialog */}
      <AlertDialog open={alertDialog.open} onOpenChange={(open) => setAlertDialog(prev => ({ ...prev, open }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{alertDialog.title}</AlertDialogTitle>
            <AlertDialogDescription>{alertDialog.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => {
              if (alertDialog.onConfirm) alertDialog.onConfirm();
              setAlertDialog({ ...alertDialog, open: false });
            }}>
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showInstagramDialog} onOpenChange={setShowInstagramDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Connect to Instagram?</AlertDialogTitle>
            <AlertDialogDescription>
              A new browser window will open where you can log into your Instagram account. Please complete the login there.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingInstagramCampaignId(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onConnectInstagram}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
};

export default CampaignOverview;