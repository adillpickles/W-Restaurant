import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, role, roles }) => {
  const user = JSON.parse(localStorage.getItem('user'));

  if (!user) {
    return <Navigate to="/login" />;
  }

  // If roles array is provided, check if user role is in the array
  if (roles && Array.isArray(roles)) {
    if (roles.includes(user.role)) {
      return children;
    }
    return <Navigate to="/login" />;
  }

  // Legacy single role check
  // Note: VIPs share the 'customer' routes but have extra perks
  if (role === 'customer' && (user.role === 'customer' || user.role === 'vip')) {
    return children;
  }

  //  NEW: Allow demoted chefs and delivery to access their respective routes
  if (role === 'chef' && (user.role === 'chef' || user.role === 'demoted_chef')) {
    return children;
  }

  if (role === 'delivery' && (user.role === 'delivery' || user.role === 'demoted_delivery')) {
    return children;
  }

  if (role && user.role !== role) {
    return <Navigate to="/login" />;
  }

  return children;
};

export default ProtectedRoute;