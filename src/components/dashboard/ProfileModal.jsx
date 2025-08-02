import React, { useState } from 'react';
import { X, User, Camera, Save } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { auth, db } from '../../lib/firebase';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';

const ProfileModal = ({ user, isOpen, onClose }) => {
  const [formData, setFormData] = useState({
    firstName: user?.firstName || user?.displayName?.split(' ')[0] || '',
    lastName: user?.lastName || user?.displayName?.split(' ')[1] || '',
    email: user?.email || ''
  });
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const getAvatarSrc = () => {
    if (user?.photoURL) {
      return user.photoURL;
    }
    return null;
  };

  const getInitials = () => {
    const firstName = formData.firstName || 'U';
    const lastName = formData.lastName || '';
    return (firstName[0] + (lastName[0] || '')).toUpperCase();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const displayName = `${formData.firstName} ${formData.lastName}`.trim();
      
      // Update Firebase Auth profile
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, {
          displayName: displayName
        });
        
        // Update Firestore user document
        const userRef = doc(db, 'users', auth.currentUser.uid);
        await updateDoc(userRef, {
          displayName: displayName,
          firstName: formData.firstName,
          lastName: formData.lastName
        });
      }
      
      console.log('Profile updated successfully');
      onClose();
    } catch (error) {
      console.error('Error updating profile:', error);
      // You could add error handling here
    } finally {
      setIsLoading(false);
    }
  };

  const handleAvatarChange = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (file && auth.currentUser) {
        try {
          const storage = getStorage();
          const avatarRef = ref(storage, `avatars/${auth.currentUser.uid}`);
          await uploadBytes(avatarRef, file);
          const downloadURL = await getDownloadURL(avatarRef);
  
          // Update Firebase Auth profile
          await updateProfile(auth.currentUser, {
            photoURL: downloadURL
          });
  
          // Update Firestore document
          const userRef = doc(db, 'users', auth.currentUser.uid);
          await updateDoc(userRef, {
            photoURL: downloadURL
          });
  
          console.log('Avatar updated');
          window.location.reload(); // Or trigger a state update
        } catch (error) {
          console.error('Avatar upload error:', error);
        }
      }
    };
    input.click();
  };
  

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-card rounded-2xl shadow-2xl border border-border glass-effect fade-in">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-muted transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold gradient-text mb-2">
              Edit Profile
            </h2>
            <p className="text-muted-foreground">
              Update your personal information
            </p>
          </div>

          {/* Avatar Section */}
          <div className="flex flex-col items-center mb-8">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-primary flex items-center justify-center overflow-hidden mb-4">
                {getAvatarSrc() ? (
                  <img 
                    src={getAvatarSrc()} 
                    alt="Profile" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-bold text-primary-foreground">
                    {getInitials()}
                  </span>
                )}
              </div>
              
              <button
                onClick={handleAvatarChange}
                className="absolute bottom-4 right-0 w-8 h-8 bg-primary rounded-full flex items-center justify-center hover:bg-primary/80 transition-colors"
              >
                <Camera className="w-4 h-4 text-primary-foreground" />
              </button>
            </div>
            
            <p className="text-sm text-muted-foreground text-center">
              Click the camera icon to change your avatar
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  name="firstName"
                  type="text"
                  placeholder="Enter first name"
                  value={formData.firstName}
                  onChange={handleInputChange}
                  className="h-12"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  name="lastName"
                  type="text"
                  placeholder="Enter last name"
                  value={formData.lastName}
                  onChange={handleInputChange}
                  className="h-12"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="Enter email"
                value={formData.email}
                onChange={handleInputChange}
                className="h-12"
                disabled={!!user?.email} // Disable if email comes from auth provider
              />
              {user?.email && (
                <p className="text-xs text-muted-foreground">
                  Email cannot be changed for Google accounts
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="flex-1 h-12"
              >
                Cancel
              </Button>
              
              <Button
                type="submit"
                disabled={isLoading}
                className="flex-1 h-12 glow-effect"
              >
                {isLoading ? (
                  'Saving...'
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProfileModal;

