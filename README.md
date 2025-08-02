# AutoDM Pro - Instagram DM Automation Platform

A modern, professional web application for automating Instagram direct messages with Firebase authentication and real-time campaign management.

## 🚀 Features

### ✅ Fully Functional (Frontend + Firebase)
- **User Authentication**: Complete signup, login, and logout with Firebase Auth
- **Google Sign-in**: One-click authentication with Google accounts
- **Email Verification**: Automated email verification for new accounts
- **Password Security**: Strong password validation with real-time feedback
- **Profile Management**: Update display name and avatar (frontend ready)
- **Campaign Management**: Create, view, and delete campaigns with Firebase Firestore
- **Real-time Updates**: Live synchronization of campaign data
- **Responsive Design**: Mobile-friendly interface with dark theme
- **Form Validation**: Comprehensive client-side validation

### 🔧 Backend Integration Required
- **Instagram Connection**: Connect Instagram accounts to campaigns
- **DM Automation**: Send automated messages via Playwright
- **File Processing**: CSV/Excel contact list processing
- **Rate Limiting**: Message sending rate control
- **Campaign Execution**: Start/stop campaign automation
- **Analytics**: Success rates and delivery statistics

## 📋 Prerequisites

Before running this application, ensure you have:

- **Node.js** (version 18 or higher)
- **pnpm** package manager
- **Firebase Project** with Authentication and Firestore enabled
- **Modern web browser** with JavaScript enabled

## 🔥 Firebase Setup

### 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Create a project" or "Add project"
3. Enter project name: `autodm-pro` (or your preferred name)
4. Enable Google Analytics (optional)
5. Click "Create project"

### 2. Enable Authentication

1. In your Firebase project, go to **Authentication** → **Sign-in method**
2. Enable the following providers:
   - **Email/Password**: Click "Enable" toggle
   - **Google**: Click "Enable", add your domain to authorized domains

### 3. Create Firestore Database

1. Go to **Firestore Database** → **Create database**
2. Choose **Start in test mode** (for development)
3. Select your preferred location
4. Click "Done"

### 4. Get Firebase Configuration

1. Go to **Project Settings** (gear icon) → **General** tab
2. Scroll down to "Your apps" section
3. Click "Web app" icon (`</>`)
4. Register app with name: `AutoDM Pro`
5. Copy the configuration object

### 5. Configure Environment Variables

Create a `.env.local` file in the project root:

```env
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=your_app_id
```

Replace the values with your actual Firebase configuration.

## 🛠️ Installation & Setup

### 1. Clone and Install Dependencies

```bash
# Navigate to project directory
cd autodm-pro

# Install dependencies
pnpm install
```

### 2. Configure Firebase

Update `src/lib/firebase.js` with your Firebase configuration if not using environment variables:

```javascript
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
};
```

### 3. Start Development Server

```bash
# Start the development server
pnpm run dev

# The application will be available at:
# http://localhost:5173
```

### 4. Build for Production

```bash
# Create production build
pnpm run build

# Preview production build
pnpm run preview
```

## 🏗️ Project Structure

```
autodm-pro/
├── src/
│   ├── components/
│   │   ├── auth/
│   │   │   ├── AuthModal.jsx          # Login/Signup modal
│   │   │   └── EmailVerification.jsx  # Email verification screen
│   │   ├── dashboard/
│   │   │   ├── Dashboard.jsx          # Main dashboard layout
│   │   │   ├── CampaignOverview.jsx   # Campaign management
│   │   │   ├── CampaignCard.jsx       # Individual campaign display
│   │   │   ├── CreateCampaignModal.jsx # Campaign creation wizard
│   │   │   └── ProfileModal.jsx       # User profile editor
│   │   ├── landing/
│   │   │   └── LandingPage.jsx        # Marketing landing page
│   │   └── ui/                        # Reusable UI components
│   ├── lib/
│   │   └── firebase.js                # Firebase configuration
│   ├── App.jsx                        # Main application component
│   ├── App.css                        # Global styles and animations
│   └── main.jsx                       # Application entry point
├── public/                            # Static assets
├── .env.local                         # Environment variables
├── package.json                       # Dependencies and scripts
└── README.md                          # This file
```

## 🎨 Design System

### Color Palette
- **Background**: Deep navy (#0f172a)
- **Cards**: Charcoal (#1e293b)
- **Primary**: Electric blue (#3b82f6)
- **Accent**: Cyan (#06b6d4)
- **Text**: Light gray (#f1f5f9)
- **Muted**: Medium gray (#64748b)

### Typography
- **Headings**: Inter font family, bold weights
- **Body**: Inter font family, regular weight
- **Code**: Monospace font family

### Components
- **Glass Effect**: Backdrop blur with subtle transparency
- **Glow Effects**: Animated glowing borders and shadows
- **Smooth Animations**: CSS transitions and keyframe animations
- **Responsive Grid**: Mobile-first design approach

## 🔐 Authentication Flow

### User Registration
1. User clicks "Sign Up" on landing page
2. AuthModal opens in signup mode
3. User enters first name, email, and password
4. Password strength is validated in real-time
5. Account is created in Firebase Auth
6. Email verification is sent automatically
7. User is redirected to email verification screen
8. After verification, user accesses dashboard

### User Login
1. User clicks "Login" on landing page
2. AuthModal opens in login mode
3. User enters email and password
4. Firebase authenticates credentials
5. User is redirected to dashboard
6. Session persists across browser sessions

### Google Sign-in
1. User clicks "Continue with Google"
2. Google OAuth popup opens
3. User authorizes the application
4. Firebase creates/updates user account
5. User is immediately redirected to dashboard

## 📊 Campaign Management

### Campaign Creation
1. User clicks "Create Campaign" in dashboard
2. CreateCampaignModal opens with 3-step wizard:
   - **Step 1**: Campaign name, message, and file upload
   - **Step 2**: Column mapping for CSV/Excel data
   - **Step 3**: Review and confirmation
3. Campaign is saved to Firestore
4. Campaign appears in dashboard with "Pending" status

### Campaign Operations
- **View**: All campaigns displayed as cards with status
- **Delete**: Remove campaigns with confirmation
- **Edit**: Modify campaign details (frontend ready)
- **Connect Instagram**: Placeholder for backend integration

### Data Structure
```javascript
// Campaign document in Firestore
{
  name: "Campaign Name",
  message: "DM template message",
  status: "pending|active|completed|paused",
  total_sent: 0,
  current_rate: 1,
  rate_limit_per_hour: 1,
  createdAt: timestamp,
  ig_account_name: "",
  cookie_file: "",
  // Additional fields for backend integration
}
```

## 🔌 Backend Integration Points

### Instagram Connection
**Location**: `CampaignOverview.jsx` → `handleConnectInstagram()`
```javascript
const handleConnectInstagram = (campaignId) => {
  // Your Instagram connection logic goes here
  // This should integrate with your Playwright automation
  console.log(`Connect Instagram for campaign: ${campaignId}`);
};
```

### File Processing
**Location**: `CreateCampaignModal.jsx` → `handleFileUpload()`
```javascript
const handleFileUpload = (file) => {
  // Your CSV/Excel processing logic goes here
  // Parse contacts and return structured data
  // Integration point for your file processing backend
};
```

### Campaign Execution
**Location**: `CampaignCard.jsx` → Campaign actions
```javascript
// Add these functions to integrate with your automation backend:
const startCampaign = (campaignId) => {
  // Start DM automation via your backend API
};

const pauseCampaign = (campaignId) => {
  // Pause ongoing campaign
};

const getCampaignStats = (campaignId) => {
  // Fetch real-time statistics
};
```

## 🚀 Deployment

### Frontend Deployment
The frontend can be deployed to any static hosting service:

- **Vercel**: Connect GitHub repository for automatic deployments
- **Netlify**: Drag and drop the `dist` folder after building
- **Firebase Hosting**: Use Firebase CLI for integrated deployment
- **AWS S3**: Upload build files to S3 bucket with static website hosting

### Environment Variables for Production
Ensure these environment variables are set in your hosting platform:
```env
VITE_FIREBASE_API_KEY=production_api_key
VITE_FIREBASE_AUTH_DOMAIN=production_domain
VITE_FIREBASE_PROJECT_ID=production_project_id
VITE_FIREBASE_STORAGE_BUCKET=production_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=production_sender_id
VITE_FIREBASE_APP_ID=production_app_id
```

## 🐛 Troubleshooting

### Common Issues

**Firebase Connection Errors**
- Verify environment variables are correctly set
- Check Firebase project configuration
- Ensure Firestore rules allow read/write access

**Authentication Issues**
- Confirm email/password provider is enabled in Firebase
- Check Google OAuth configuration for Google Sign-in
- Verify authorized domains in Firebase Auth settings

**Build Errors**
- Run `pnpm install` to ensure all dependencies are installed
- Clear node_modules and reinstall if needed
- Check for TypeScript errors in components

**Styling Issues**
- Ensure Tailwind CSS is properly configured
- Check for conflicting CSS classes
- Verify dark mode is enabled in the application

### Development Tips

**Hot Reloading**
The development server supports hot reloading. Changes to components will automatically refresh the browser.

**Console Debugging**
Use browser developer tools to monitor:
- Firebase authentication state
- Firestore database operations
- Network requests and responses
- Component state changes

**Firebase Emulator**
For local development, consider using Firebase emulators:
```bash
# Install Firebase CLI
npm install -g firebase-tools

# Initialize emulators
firebase init emulators

# Start emulators
firebase emulators:start
```

## 📈 Performance Optimization

### Code Splitting
The application uses React lazy loading for optimal performance:
- Components are loaded on-demand
- Reduces initial bundle size
- Improves page load times

### Firebase Optimization
- Firestore queries are optimized with proper indexing
- Real-time listeners are cleaned up on component unmount
- Authentication state is cached for faster subsequent loads

### Asset Optimization
- Images are optimized for web delivery
- CSS is minified in production builds
- JavaScript bundles are compressed

## 🔒 Security Considerations

### Firebase Security Rules
Update Firestore security rules for production:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only access their own data
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      
      // Users can only access their own campaigns
      match /campaigns/{campaignId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}
```

### Environment Variables
- Never commit `.env.local` to version control
- Use different Firebase projects for development and production
- Rotate API keys regularly

### Input Validation
- All user inputs are validated on the frontend
- Additional server-side validation should be implemented
- Sanitize data before storing in Firestore

## 🤝 Contributing

### Development Workflow
1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-feature`
3. Make changes and test thoroughly
4. Commit with descriptive messages
5. Push to your fork and create a pull request

### Code Standards
- Use ESLint and Prettier for code formatting
- Follow React best practices and hooks guidelines
- Write descriptive component and function names
- Add comments for complex logic

### Testing
- Test all authentication flows
- Verify Firebase integration works correctly
- Check responsive design on multiple devices
- Validate form inputs and error handling

## 📞 Support

For issues and questions:
- Check the troubleshooting section above
- Review Firebase documentation for authentication and Firestore
- Consult React and Vite documentation for frontend issues

## 📄 License

This project is licensed under the MIT License. See the LICENSE file for details.

---

**Built with ❤️ using React, Firebase, and Tailwind CSS**

