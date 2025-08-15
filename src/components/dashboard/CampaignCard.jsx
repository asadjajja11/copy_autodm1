import React, { useState } from 'react';
import {
  Instagram,
  Trash2,
  MoreVertical,
  CheckCircle,
  Clock,
  AlertCircle,
  Play,
  Pause,
  BarChart3,
  MessageSquare
} from 'lucide-react';
import { Button } from '../ui/button';

const CampaignCard = ({ campaign, onDelete, onConnectInstagram, onToggleStatus, isConnecting, animationDelay = 0 }) => {
  const [showMenu, setShowMenu] = useState(false);

  const getStatusIcon = () => {
    if (isCompleted) return <CheckCircle className="w-4 h-4 text-green-500" />;
    switch (campaign.status) {
      case 'active':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'paused':
        return <Pause className="w-4 h-4 text-blue-500" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'pending':
      default:
        return <Clock className="w-4 h-4 text-yellow-500" />;
    }
  };

  const getStatusText = () => {
    if (isCompleted) return 'Completed';
    switch (campaign.status) {
      case 'active':
        return 'Active';
      case 'paused':
        return 'Paused';
      case 'error':
        return 'Error';
      case 'pending':
      default:
        return 'Pending';
    }
  };

  const getStatusColor = () => {
    if (isCompleted) return 'bg-green-500/10 text-green-500';
    switch (campaign.status) {
      case 'active':
        return 'bg-green-500/10 text-green-500';
      case 'paused':
        return 'bg-blue-500/10 text-blue-500';
      case 'error':
        return 'bg-red-500/10 text-red-500';
      case 'pending':
      default:
        return 'bg-yellow-500/10 text-yellow-500';
    }
  };



  const handleDelete = () => {
    // The ONLY job of this function is to call the prop from the parent.
    // It passes the campaign ID upwards.
    onDelete(campaign.id);

    // We also close the menu immediately for a better user experience.
    setShowMenu(false);
  };




  // const totalSent = campaign.total_sent || 0;
  // const totalContacts = campaign.total_contacts || 0;
  // const totalReplies = campaign.total_replies || 0;

  // const progress = campaign.totalContacts > 0
  //   ? (campaign.messagesSent / campaign.totalContacts) * 100
  //   : 0;

  //   // 2. Calculate Response Rate Percentage
  //   const responseRate = totalSent > 0 ? (totalReplies / totalSent) * 100 : 0;




  // 2nd time chanhged to this REPLACE WITH THIS
  // const totalSent = campaign.total_sent || 0;
  // const totalContacts = campaign.total_contacts || 0;
  // const totalReplies = campaign.total_replies || 0;

  // // Use the correct snake_case variable names from Firestore
  // const progress = totalContacts > 0
  //   ? (totalSent / totalContacts) * 100
  //   : 0;

  // // This calculation is already correct because it uses the variables we defined above
  // const responseRate = totalSent > 0 ? (totalReplies / totalSent) * 100 : 0;



  const totalSent = campaign.total_sent || 0;
  const totalContacts = campaign.total_contacts || 0;
  const totalReplies = campaign.total_replies || 0;
  const totalBroken = campaign.total_broken || 0; // <-- Get the new data

  // Calculate percentages for the progress bar
  const sentPercentage = totalContacts > 0 ? (totalSent / totalContacts) * 100 : 0;
  const brokenPercentage = totalContacts > 0 ? (totalBroken / totalContacts) * 100 : 0;
  const totalProgress = sentPercentage + brokenPercentage;

  // Response rate calculation is still correct
  const responseRate = totalSent > 0 ? (totalReplies / totalSent) * 100 : 0;
  const isCompleted = totalContacts > 0 && totalSent + totalBroken >= totalContacts;
  return (
    <>
      <div
        className="bg-card rounded-xl border border-border p-6 hover:shadow-lg transition-all duration-300 card-hover fade-in"
        style={{ animationDelay: `${animationDelay}s` }}
      >
        <div>
          {/* Header */}
          <div className="flex justify-between items-start mb-4">
            <div className="flex-1">
              <h3 className="text-lg font-semibold mb-2">{campaign.name}</h3>
              <div className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor()}`}>
                {getStatusIcon()}
                <span>{getStatusText()}</span>
              </div>
            </div>

            <div className="relative flex items-center"> {/* <-- Wrap buttons in a flex container */}

              {/* --- ADD THIS PLAY/PAUSE BUTTON --- */}


              {/* --- THIS IS THE NEW, CORRECTED BUTTON LOGIC --- */}
              {isCompleted ? (
                // If the campaign is complete, show a disabled "Completed" icon
                <div
                  className="p-2 text-green-500 cursor-not-allowed"
                  title="Campaign is complete"
                >
                  <CheckCircle className="w-4 h-4" />
                </div>
              ) : (
                // Otherwise, show the Play or Pause button
                <>
                  {campaign.status === 'active' ? (
                    // PAUSE BUTTON
                    <button
                      onClick={() => onToggleStatus(campaign.id, campaign.status)}
                      className="p-2 hover:bg-muted rounded-lg transition-colors text-yellow-500"
                      title="Pause Campaign"
                    >
                      <Pause className="w-4 h-4" />
                    </button>
                  ) : (
                    // PLAY BUTTON
                    <button
                      onClick={() => onToggleStatus(campaign.id, campaign.status)}
                      title={!campaign.session_data ? "Connect Instagram to start" : "Start Campaign"}
                      disabled={!campaign.session_data}
                      className={`p-2 rounded-lg transition-colors text-green-500 ${!campaign.session_data
                          ? 'cursor-not-allowed text-gray-600'
                          : 'hover:bg-muted'
                        }`}
                    >
                      <Play className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}

              {/* The delete button is separate and unchanged */}
              <button
                onClick={() => onDelete(campaign.id)}
                className="p-2 hover:bg-muted rounded-lg transition-colors text-destructive"
                title="Delete Campaign"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress */}
          <div className="mb-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium">{`${totalSent + totalBroken} / ${totalContacts}`}</span>
            </div>
            {/* THIS IS THE FIX: The container is now a flexbox */}
            <div className="w-full bg-muted rounded-full h-2 flex overflow-hidden">
              {/* Blue bar for 'sent' */}
              <div
                className="bg-primary h-2 transition-all duration-500"
                style={{ width: `${sentPercentage}%` }}
              ></div>
              {/* Red bar for 'broken' */}
              <div
                className="bg-destructive h-2 transition-all duration-500"
                style={{ width: `${brokenPercentage}%` }}
              ></div>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {totalProgress.toFixed(1)}% complete
            </div>
          </div>

          {/* Live Stats */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="text-center p-2 bg-muted/50 rounded-lg">
              <div className="text-lg font-bold text-primary">{totalSent}</div>
              <div className="text-xs text-muted-foreground">Sent</div>
            </div>
            {/* New 'Broken' Stat */}
            <div className="text-center p-2 bg-muted/50 rounded-lg">
              <div className="text-lg font-bold text-destructive">{totalBroken}</div>
              <div className="text-xs text-muted-foreground">Broken</div>
            </div>
            <div className="text-center p-2 bg-muted/50 rounded-lg">
              <div className="text-lg font-bold">{totalReplies}</div>
              <div className="text-xs text-muted-foreground">Replies</div>
            </div>
          </div>
        </div>

        {/* Instagram Connection */}
        <div className="border-t border-border pt-4">
          {/* THIS IS THE FIX: Check for `session_data` instead of `cookie_file` */}
          {campaign.session_data ? (
            // If session_data exists, we are "Connected"
            <div className="flex items-center space-x-3 p-3 bg-green-500/10 rounded-lg border border-green-500/20">
              <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                <Instagram className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1">
                <div className="font-medium text-green-500">Connected</div>
                {/* Make sure we display the correct field: 'ig_account_name' from older campaigns or 'ig_username' from newer ones */}
                <div className="text-sm text-muted-foreground">{campaign.ig_account_name || campaign.ig_username}</div>
              </div>
              <CheckCircle className="w-5 h-5 text-green-500" />
            </div>
          ) : (
            // If it is missing, show the "Connect" button
            <Button
              onClick={() => onConnectInstagram(campaign.id)}
              variant="outline"
              className="w-full glow-effect"
              disabled={isConnecting}
            >
              <Instagram className="w-4 h-4 mr-2" />
              {isConnecting ? 'Connecting...' : 'Connect Instagram'}
            </Button>
          )}
        </div>
      </div>

      {/* Instagram Login Modal
      {showInstagramModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-card rounded-2xl shadow-2xl border border-border glass-effect fade-in">
            <div className="p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <Instagram className="w-8 h-8 text-white" />
              </div>
              
              <h3 className="text-2xl font-bold mb-4">Connect Instagram Account</h3>
              <p className="text-muted-foreground mb-8">
                Connect your Instagram account to start sending automated DMs for "{campaign.name}"
              </p>
              
              <div className="space-y-4">
                <Button
                  onClick={handleInstagramLogin}
                  className="w-full h-12 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 glow-effect"
                >
                  <Instagram className="w-5 h-5 mr-2" />
                  Login with Instagram
                </Button>
                
                <Button
                  onClick={() => setShowInstagramModal(false)}
                  variant="outline"
                  className="w-full h-12"
                >
                  Cancel
                </Button>
              </div>
              
              <p className="text-xs text-muted-foreground mt-6">
                Your login credentials are secure and only used for automation purposes.
              </p>
            </div>
          </div>
        </div>
      )} */}

      {/* Click outside to close menu */}
      {showMenu && (
        <div
          className="fixed inset-0 z-10"
          onClick={() => setShowMenu(false)}
        />
      )}
    </>
  );
};

export default CampaignCard;

