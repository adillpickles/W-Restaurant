import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, role }) => {
  const user = JSON.parse(localStorage.getItem('user'));

  if (!user) {
    return <Navigate to="/login" />;
  }

  // Role Check
  // Note: VIPs share the 'customer' routes but have extra perks
  if (role === 'customer' && (user.role === 'customer' || user.role === 'vip')) {
    return children;
  }

  if (role && user.role !== role) {
    return <Navigate to="/login" />; // Or a "Not Authorized" page
  }

  return children;
};

export default ProtectedRoute;