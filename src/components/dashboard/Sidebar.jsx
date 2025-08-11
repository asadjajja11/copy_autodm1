import React, { useState } from 'react';
import { User, BarChart3, MessageSquare, LogOut, Menu, X, Crown, Zap, CreditCard } from 'lucide-react';

const Sidebar = ({ activeTab, onTabChange, user, userPlan, onSignOut, onUpgradePlan }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const menuItems = [
    {
      id: 'profile',
      icon: User,
      label: 'Profile',
      description: 'Manage your account'
    },
    {
      id: 'dashboard',
      icon: MessageSquare,
      label: 'Dashboard',
      description: 'Campaign management'
    },
    {
      id: 'lead-generation',
      icon: BarChart3,
      label: 'Lead Generation',
      description: 'Generate leads'
    }
  ];

  const getInitials = () => {
    if (user?.displayName) {
      return user.displayName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return user?.email?.[0]?.toUpperCase() || 'U';
  };

  const getPlanInfo = () => {
    const plan = userPlan?.plan || 'free';
    switch (plan) {
      case 'basic':
        return { name: 'Basic', icon: Zap, color: 'text-blue-500', total_credits: 1000 };
      case 'pro':
        return { name: 'Premium', icon: Crown, color: 'text-purple-500', total_credits: 5000 };
      default:
        return { name: 'Free', icon: User, color: 'text-gray-500', total_credits: 100 };
    }
  };

  const planInfo = getPlanInfo();
  const PlanIcon = planInfo.icon;

  const creditsUsed = userPlan?.credits_used || 0; // Let's assume this field exists on userPlan
  const totalCredits = planInfo.total_credits;

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const handleTabChange = (tabId) => {
    onTabChange(tabId);
    setIsMobileMenuOpen(false); // Close mobile menu when tab is selected
  };

  const SidebarContent = ({ isMobile = false }) => (
    <div className={`${isMobile ? 'w-full' : 'w-28'} bg-card border-r border-border flex flex-col ${isMobile ? 'p-6' : 'items-center py-6'} space-y-6`}>
      {/* User Avatar */}
      <div className={`flex ${isMobile ? 'flex-row items-center space-x-4' : 'flex-col items-center text-center'}`}>
        <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center overflow-hidden flex-shrink-0">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-sm font-bold text-primary-foreground">
              {getInitials()}
            </span>
          )}
        </div>
        <div className={isMobile ? 'flex-1' : 'mt-2'}>
          <p className="font-semibold text-foreground text-sm">{user?.displayName || 'User'}</p>
          {/* THIS LINE ADDS THE PLAN NAME DIRECTLY UNDERNEATH */}
          <p className={`text-xs font-medium ${planInfo.color}`}>{planInfo.name}</p>
        </div>
      </div>


      {/* Plan Info */}
      <div className={`${isMobile ? 'w-full' : 'w-24'} bg-muted/50 rounded-xl p-2`}>
        <div className={`flex items-center ${isMobile ? 'justify-between' : 'flex-col text-center space-y-1'}`}>

          {/* This block handles the display for both mobile and desktop */}
          <div className={`flex items-center ${isMobile ? 'space-x-3' : 'flex-col'}`}>
          </div>

          {/* Mobile upgrade button (unchanged) */}
          {isMobile && userPlan?.plan === 'free' && (
            <button
              onClick={onUpgradePlan}
              className="text-xs bg-primary text-primary-foreground px-2 py-1 rounded-md hover:bg-primary/90 transition-colors"
            >
              Upgrade
            </button>
          )}
        </div>
      </div>

      <div className="h-3" />
      <div className="h-3" />


      {/* Navigation Items */}
      <div className={`flex ${isMobile ? 'flex-col space-y-2' : 'flex-col space-y-4'}`}>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => handleTabChange(item.id)}
              className={`
            ${isMobile ? 'w-full p-3 rounded-xl flex items-center space-x-3' : 'w-12 h-12 rounded-xl flex items-center justify-center'} 
            transition-all duration-200
            ${isActive
                  ? 'bg-primary text-primary-foreground shadow-lg'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }
          `}
              title={item.label}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {isMobile && (
                <div className="text-left">
                  <p className="font-medium">{item.label}</p>
                  <p className="text-xs opacity-70">{item.description}</p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Upgrade Button (for non-mobile free users) */}
      {!isMobile && (
        <button
          onClick={onUpgradePlan}
          className="w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-r from-blue-500 to-purple-500 text-white hover:from-blue-600 hover:to-purple-600 transition-all duration-200 shadow-lg"
          title="Upgrade Plan"
        >
          <CreditCard className="w-5 h-5" />
        </button>
      )}

      {/* Sign Out Button */}
      <div className={`${isMobile ? 'w-full mt-8' : 'flex-1 flex items-end'}`}>
        <button
          onClick={onSignOut}
          className={`
        ${isMobile ? 'w-full p-3 rounded-xl flex items-center space-x-3' : 'w-12 h-12 rounded-xl flex items-center justify-center'} 
        text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-200
      `}
          title="Sign Out"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {isMobile && <span className="font-medium">Sign Out</span>}
        </button>
      </div>
    </div>
  );


  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={toggleMobileMenu}
        className="lg:hidden fixed top-4 left-4 z-50 w-10 h-10 rounded-lg bg-card border border-border flex items-center justify-center text-foreground hover:bg-muted transition-colors"
      >
        {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-background/80 backdrop-blur-sm">
          <div className="fixed left-0 top-0 h-full w-80 max-w-[80vw] bg-background border-r border-border shadow-xl">
            <SidebarContent isMobile={true} />
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <div className="hidden lg:block w-28">
        <SidebarContent isMobile={false} />
      </div>
    </>
  );
};

export default Sidebar;