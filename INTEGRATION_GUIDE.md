# AutoDM Pro - Backend Integration Guide

This guide will help you integrate the AutoDM Pro frontend with Firebase Authentication and your Python/Playwright backend.

## 🔥 Firebase Authentication Integration

### 1. Setup Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or use existing one
3. Enable Authentication and configure providers:
   - Email/Password
   - Google Sign-in

### 2. Install Firebase SDK

```bash
npm install firebase
```

### 3. Firebase Configuration

Create `src/lib/firebase.js`:

```javascript
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
```

### 4. Update AuthModal Component

Replace the mock authentication in `src/components/auth/AuthModal.jsx`:

```javascript
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification
} from 'firebase/auth';
import { auth, googleProvider } from '../../lib/firebase';

// Replace handleSubmit function
const handleSubmit = async (e) => {
  e.preventDefault();
  setIsLoading(true);
  
  try {
    if (mode === 'signup') {
      const userCredential = await createUserWithEmailAndPassword(
        auth, 
        formData.email, 
        formData.password
      );
      await sendEmailVerification(userCredential.user);
      onAuthSuccess({ email: formData.email }, true);
    } else {
      const userCredential = await signInWithEmailAndPassword(
        auth, 
        formData.email, 
        formData.password
      );
      onAuthSuccess(userCredential.user, false);
    }
  } catch (error) {
    setErrors({ general: error.message });
  } finally {
    setIsLoading(false);
  }
};

// Replace handleGoogleAuth function
const handleGoogleAuth = async () => {
  setIsLoading(true);
  try {
    const result = await signInWithPopup(auth, googleProvider);
    onAuthSuccess(result.user, false);
  } catch (error) {
    setErrors({ general: error.message });
  } finally {
    setIsLoading(false);
  }
};
```

### 5. Update App Component

Replace the mock authentication in `src/App.jsx`:

```javascript
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setCurrentView('landing');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  if (loading) {
    return <div>Loading...</div>; // Add a proper loading component
  }

  // Rest of your component logic
}
```

## 🐍 Python Backend Integration

### 1. Backend API Structure

Create these endpoints in your Python backend:

```python
# Flask example structure
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend

# Campaign Management
@app.route('/api/campaigns', methods=['GET'])
def get_campaigns():
    # Return user's campaigns
    pass

@app.route('/api/campaigns', methods=['POST'])
def create_campaign():
    # Create new campaign
    pass

@app.route('/api/campaigns/<campaign_id>', methods=['DELETE'])
def delete_campaign(campaign_id):
    # Delete campaign
    pass

# File Upload
@app.route('/api/upload-contacts', methods=['POST'])
def upload_contacts():
    # Handle CSV/Excel file upload
    # Parse and return column information
    pass

# Instagram Integration
@app.route('/api/instagram/connect', methods=['POST'])
def connect_instagram():
    # Handle Instagram account connection
    # Store credentials securely
    pass

# Message Automation
@app.route('/api/campaigns/<campaign_id>/start', methods=['POST'])
def start_campaign(campaign_id):
    # Start Playwright automation
    pass
```

### 2. Frontend API Integration

Create `src/lib/api.js`:

```javascript
const API_BASE = process.env.VITE_API_URL || 'http://localhost:5000/api';

class ApiClient {
  async request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    // Add Firebase auth token
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      config.headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(url, config);
    
    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`);
    }
    
    return response.json();
  }

  // Campaign methods
  async getCampaigns() {
    return this.request('/campaigns');
  }

  async createCampaign(campaignData) {
    return this.request('/campaigns', {
      method: 'POST',
      body: JSON.stringify(campaignData),
    });
  }

  async deleteCampaign(campaignId) {
    return this.request(`/campaigns/${campaignId}`, {
      method: 'DELETE',
    });
  }

  // File upload
  async uploadContacts(file) {
    const formData = new FormData();
    formData.append('file', file);
    
    return this.request('/upload-contacts', {
      method: 'POST',
      headers: {}, // Remove Content-Type for FormData
      body: formData,
    });
  }

  // Instagram integration
  async connectInstagram(campaignId, credentials) {
    return this.request('/instagram/connect', {
      method: 'POST',
      body: JSON.stringify({ campaignId, credentials }),
    });
  }
}

export const api = new ApiClient();
```

### 3. Update Components to Use Real API

Update `src/components/dashboard/CampaignOverview.jsx`:

```javascript
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

const CampaignOverview = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCampaigns();
  }, []);

  const loadCampaigns = async () => {
    try {
      const data = await api.getCampaigns();
      setCampaigns(data);
    } catch (error) {
      console.error('Failed to load campaigns:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCampaign = async (campaignData) => {
    try {
      const newCampaign = await api.createCampaign(campaignData);
      setCampaigns([...campaigns, newCampaign]);
      setShowCreateModal(false);
    } catch (error) {
      console.error('Failed to create campaign:', error);
    }
  };

  // Rest of component logic
};
```

### 4. File Upload Integration

Update `src/components/dashboard/CreateCampaignModal.jsx`:

```javascript
import { api } from '../../lib/api';

const handleFileUpload = async (e) => {
  const file = e.target.files[0];
  if (file) {
    setFormData(prev => ({ ...prev, file }));
    setIsLoading(true);
    
    try {
      const result = await api.uploadContacts(file);
      setUploadedData(result);
      setCurrentStep(2);
    } catch (error) {
      setErrors({ file: 'Failed to upload file' });
    } finally {
      setIsLoading(false);
    }
  }
};
```

## 🔐 Security Implementation

### 1. Environment Variables

Create `.env` file:

```env
VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_API_URL=http://localhost:5000/api
```

### 2. Backend Authentication

Verify Firebase tokens in your Python backend:

```python
import firebase_admin
from firebase_admin import credentials, auth
from functools import wraps

# Initialize Firebase Admin
cred = credentials.Certificate("path/to/serviceAccountKey.json")
firebase_admin.initialize_app(cred)

def verify_token(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        token = request.headers.get('Authorization')
        if not token:
            return jsonify({'error': 'No token provided'}), 401
        
        try:
            # Remove 'Bearer ' prefix
            token = token.split(' ')[1]
            decoded_token = auth.verify_id_token(token)
            request.user = decoded_token
            return f(*args, **kwargs)
        except Exception as e:
            return jsonify({'error': 'Invalid token'}), 401
    
    return decorated_function

# Use decorator on protected routes
@app.route('/api/campaigns', methods=['GET'])
@verify_token
def get_campaigns():
    user_id = request.user['uid']
    # Return campaigns for this user
```

## 🚀 Deployment

### 1. Frontend Deployment

Build the frontend:
```bash
npm run build
```

Deploy the `dist/` folder to:
- Vercel
- Netlify
- Firebase Hosting
- AWS S3 + CloudFront

### 2. Backend Deployment

Deploy your Python backend to:
- Heroku
- AWS EC2
- Google Cloud Run
- DigitalOcean

### 3. Environment Configuration

Update environment variables for production:
- Firebase config
- API endpoints
- CORS settings

## 📊 Real-time Updates

### WebSocket Integration

For real-time campaign updates:

```javascript
// src/lib/websocket.js
class WebSocketClient {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.listeners = new Map();
  }

  connect() {
    this.ws = new WebSocket(this.url);
    
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      const listeners = this.listeners.get(data.type) || [];
      listeners.forEach(callback => callback(data));
    };
  }

  subscribe(eventType, callback) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType).push(callback);
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }
}

export const wsClient = new WebSocketClient('ws://localhost:8080');
```

## 🧪 Testing

### 1. Frontend Testing

```bash
npm install --save-dev @testing-library/react @testing-library/jest-dom vitest
```

### 2. API Testing

Test your API endpoints with:
- Postman
- Jest/Vitest
- Python unittest

### 3. E2E Testing

Consider adding:
- Cypress
- Playwright (for frontend testing)

## 📝 Next Steps

1. **Set up Firebase project** and get configuration
2. **Create Python backend** with the suggested endpoints
3. **Implement Playwright automation** for Instagram DM sending
4. **Add real-time updates** with WebSockets
5. **Deploy to production** with proper environment variables
6. **Add monitoring and analytics**

This integration guide provides a complete roadmap for connecting your beautiful frontend with a robust backend system. The modular structure makes it easy to implement features incrementally.

