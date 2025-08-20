import React, { useState } from 'react';
import { X, User, Camera, Save } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { auth, db } from '../../lib/firebase';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';

const ProfileModal = ({ user, isOpen, onClose }) => {
  // const [formData, setFormData] = useState({
  //   firstName: user?.firstName || user?.displayName?.split(' ')[0] || '',
  //   lastName: user?.lastName || user?.displayName?.split(' ')[1] || '',
  //   email: user?.email || ''
  // });
  // const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const getAvatarSrc = () => {
    if (user?.photoURL) {
      return user.photoURL;
    }
    return null;
  };

  const getInitials = () => {
    const name = user?.displayName || user?.email || 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // const handleInputChange = (e) => {
  //   const { name, value } = e.target;
  //   setFormData(prev => ({ ...prev, [name]: value }));
  // };

  // const handleSubmit = async (e) => {
  //   e.preventDefault();
  //   setIsLoading(true);

  //   try {
  //     const displayName = `${formData.firstName} ${formData.lastName}`.trim();

  //     // Update Firebase Auth profile
  //     if (auth.currentUser) {
  //       await updateProfile(auth.currentUser, {
  //         displayName: displayName
  //       });

  //       // Update Firestore user document
  //       const userRef = doc(db, 'users', auth.currentUser.uid);
  //       await updateDoc(userRef, {
  //         displayName: displayName,
  //         firstName: formData.firstName,
  //         lastName: formData.lastName
  //       });
  //     }

  //     console.log('Profile updated successfully');
  //     onClose();
  //   } catch (error) {
  //     console.error('Error updating profile:', error);
  //     // You could add error handling here
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };

  // const handleAvatarChange = () => {
  //   const input = document.createElement('input');
  //   input.type = 'file';
  //   input.accept = 'image/*';
  //   input.onchange = async (e) => {
  //     const file = e.target.files[0];
  //     if (file && auth.currentUser) {
  //       try {
  //         const storage = getStorage();
  //         const avatarRef = ref(storage, `avatars/${auth.currentUser.uid}`);
  //         await uploadBytes(avatarRef, file);
  //         const downloadURL = await getDownloadURL(avatarRef);

  //         // Update Firebase Auth profile
  //         await updateProfile(auth.currentUser, {
  //           photoURL: downloadURL
  //         });

  //         // Update Firestore document
  //         const userRef = doc(db, 'users', auth.currentUser.uid);
  //         await updateDoc(userRef, {
  //           photoURL: downloadURL
  //         });

  //         console.log('Avatar updated');
  //         window.location.reload(); // Or trigger a state update
  //       } catch (error) {
  //         console.error('Avatar upload error:', error);
  //       }
  //     }
  //   };
  //   input.click();
  // };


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
              Your Profile
            </h2>
            <p className="text-muted-foreground">
              View your account information
            </p>
          </div>

          {/* Avatar Section */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-24 h-24 rounded-full bg-primary flex items-center justify-center overflow-hidden">
              {getAvatarSrc() ? (
                <img src={getAvatarSrc()} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-primary-foreground">{getInitials()}</span>
              )}
            </div>
          </div>

          <div className="space-y-4 text-left">
            <div className="flex items-baseline justify-between border-b border-border/50 pb-2">
              <Label className="text-sm text-muted-foreground">Display Name</Label>
              <p className="text-lg font-semibold">{user?.displayName || 'Not Set'}</p>
            </div>
            <div className="flex items-baseline justify-between border-b border-border/50 pb-2">
              <Label className="text-sm text-muted-foreground">Email Address</Label>
              <p className="text-lg font-semibold">{user?.email}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileModal;

