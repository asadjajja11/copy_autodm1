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
    // If the campaign is active, we render the new animated container.
    // Otherwise, we render the original, simpler card.
    campaign.status === 'active' ? (
      <div
        className="active-campaign-card fade-in h-full" // Added h-full
        style={{ animationDelay: `${animationDelay}s` }}
      >
        {/* The wrapper for the floating points animation */}
        <div className="points_wrapper">
          {[...Array(10)].map((_, i) => <i key={i} className="point"></i>)}
        </div>

        {/* Your original card content now goes inside this inner wrapper */}
        <div className="relative z-10 bg-card rounded-xl p-6 h-full flex flex-col justify-between">
          {/* All your original content from here down is preserved */}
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
              <div className="relative flex items-center">
                {isCompleted ? (
                  <div className="p-2 text-green-500 cursor-not-allowed" title="Campaign is complete">
                    <CheckCircle className="w-4 h-4" />
                  </div>
                ) : (
                  <>
                    {campaign.status === 'active' ? (
                      <button onClick={() => onToggleStatus(campaign.id, campaign.status)} className="p-2 hover:bg-muted rounded-lg transition-colors text-yellow-500" title="Pause Campaign">
                        <Pause className="w-4 h-4" />
                      </button>
                    ) : (
                      <button onClick={() => onToggleStatus(campaign.id, campaign.status)} title={!campaign.session_data ? "Connect Instagram to start" : "Start Campaign"} disabled={!campaign.session_data} className={`p-2 rounded-lg transition-colors text-green-500 ${!campaign.session_data ? 'cursor-not-allowed text-gray-600' : 'hover:bg-muted'}`}>
                        <Play className="w-4 h-4" />
                      </button>
                    )}
                  </>
                )}
                <button onClick={() => onDelete(campaign.id)} className="p-2 hover:bg-muted rounded-lg transition-colors text-destructive" title="Delete Campaign">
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
              <div className="w-full bg-muted rounded-full h-2 flex overflow-hidden">
                <div className="bg-primary h-2 transition-all duration-500" style={{ width: `${sentPercentage}%` }}></div>
                <div className="bg-destructive h-2 transition-all duration-500" style={{ width: `${brokenPercentage}%` }}></div>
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

          {/* --- RESTORED: Instagram Connection Block --- */}
          <div className="border-t border-border pt-4">
            {campaign.session_data && (campaign.ig_account_name || campaign.ig_username) ? (
              <div className="flex items-center space-x-3 p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                  <Instagram className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1">
                  <div className="font-medium text-green-500">Connected</div>
                  <div className="text-sm text-muted-foreground">{campaign.ig_account_name || campaign.ig_username}</div>
                </div>
                <CheckCircle className="w-5 h-5 text-green-500" />
              </div>
            ) : (
              <Button onClick={() => onConnectInstagram(campaign.id)} variant="outline" className="w-full glow-effect" disabled={isConnecting}>
                <Instagram className="w-4 h-4 mr-2" />
                {isConnecting ? 'Connecting...' : 'Connect Instagram'}
              </Button>
            )}
          </div>
        </div>
      </div>
    ) : (
      // If the campaign is NOT active, render the original, non-animated card
      <div
        className="bg-card rounded-xl border border-border p-6 hover:shadow-lg transition-all duration-300 card-hover fade-in flex flex-col justify-between h-full"
        style={{ animationDelay: `${animationDelay}s` }}
      >
        {/* All your original card content is pasted here again, UNCHANGED */}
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
            <div className="relative flex items-center">
              {isCompleted ? (
                <div className="p-2 text-green-500 cursor-not-allowed" title="Campaign is complete">
                  <CheckCircle className="w-4 h-4" />
                </div>
              ) : (
                <>
                  {campaign.status === 'active' ? (
                    <button onClick={() => onToggleStatus(campaign.id, campaign.status)} className="p-2 hover:bg-muted rounded-lg transition-colors text-yellow-500" title="Pause Campaign">
                      <Pause className="w-4 h-4" />
                    </button>
                  ) : (
                    <button onClick={() => onToggleStatus(campaign.id, campaign.status)} title={!campaign.session_data ? "Connect Instagram to start" : "Start Campaign"} disabled={!campaign.session_data} className={`p-2 rounded-lg transition-colors text-green-500 ${!campaign.session_data ? 'cursor-not-allowed text-gray-600' : 'hover:bg-muted'}`}>
                      <Play className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
              <button onClick={() => onDelete(campaign.id)} className="p-2 hover:bg-muted rounded-lg transition-colors text-destructive" title="Delete Campaign">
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
            <div className="w-full bg-muted rounded-full h-2 flex overflow-hidden">
              <div className="bg-primary h-2 transition-all duration-500" style={{ width: `${sentPercentage}%` }}></div>
              <div className="bg-destructive h-2 transition-all duration-500" style={{ width: `${brokenPercentage}%` }}></div>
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

        {/* --- RESTORED: Instagram Connection Block --- */}
        <div className="border-t border-border pt-4">
          {campaign.session_data && (campaign.ig_account_name || campaign.ig_username) ? (
            <div className="flex items-center space-x-3 p-3 bg-green-500/10 rounded-lg border border-green-500/20">
              <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                <Instagram className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1">
                <div className="font-medium text-green-500">Connected</div>
                <div className="text-sm text-muted-foreground">{campaign.ig_account_name || campaign.ig_username}</div>
              </div>
              <CheckCircle className="w-5 h-5 text-green-500" />
            </div>
          ) : (
            <Button onClick={() => onConnectInstagram(campaign.id)} variant="outline" className="w-full glow-effect" disabled={isConnecting}>
              <Instagram className="w-4 h-4 mr-2" />
              {isConnecting ? 'Connecting...' : 'Connect Instagram'}
            </Button>
          )}
        </div>
      </div>
    )
  );
};

export default CampaignCard;

