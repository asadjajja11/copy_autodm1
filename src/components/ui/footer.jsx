// src/components/ui/Footer.jsx
import React from 'react';

const Footer = () => {
  return (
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
  );
};

export default Footer;