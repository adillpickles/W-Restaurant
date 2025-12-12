import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AIChatWidget from '../components/AIChatWidget';

const Landing = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));

  // Helper to get the correct dashboard link
  const getDashboardLink = () => {
    if (!user) return '/login';
    if (user.role === 'vip') return '/customer';
    if (user.role === 'demoted_chef') return '/chef';
    if (user.role === 'demoted_delivery') return '/delivery';
    return `/${user.role}`;
  };

  return (
    <div className="min-h-screen bg-restaurant-bg bg-cover bg-fixed flex flex-col items-center justify-center relative">
      {/* Dark Overlay for readability */}
      <div className="absolute inset-0 bg-black/40 z-0"></div>

      <div className="z-10 text-center text-white space-y-6 p-4">
        <h1 className="text-6xl font-bold tracking-tight drop-shadow-lg">
          W Restaurant
        </h1>
        <p className="text-xl font-light max-w-2xl mx-auto drop-shadow-md">
          Experience the future of dining. AI-curated menus, seamless delivery, and a community-driven culinary journey.
        </p>
        
        {/* New User Promo Badge */}
        {!user && (
            <div className="bg-white/20 backdrop-blur-md border border-white/40 rounded-full px-6 py-2 inline-block animate-bounce shadow-lg">
                <span className="text-yellow-300 font-bold text-lg">🎉 Special Offer: </span>
                <span className="text-white font-semibold">50% OFF your first order!</span>
            </div>
        )}

         <div className="flex gap-4 justify-center mt-8">
          {/* FIX: Add Guest Browse Button */}
          <Link 
            to="/menu" 
            className="bg-white text-gray-900 px-8 py-3 rounded-full font-bold transition transform hover:scale-105 shadow-lg"
          >
            Browse Menu
          </Link>

          {!user ? (
            <>
              <Link 
                to="/login"
                className="bg-primary-red hover:bg-red-700 text-white px-8 py-3 rounded-full font-bold transition transform hover:scale-105 shadow-lg"
              >
                Log In
              </Link>
              <Link 
                to="/register" 
                className="bg-glass-white hover:bg-white text-gray-900 px-8 py-3 rounded-full font-bold transition transform hover:scale-105 shadow-lg backdrop-blur-sm"
              >
                Register Now
              </Link>
            </>
          ) : (
            <Link 
              to={getDashboardLink()}
              className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-full font-bold transition transform hover:scale-105 shadow-lg"
            >
              Go to Dashboard
            </Link>
          )}
        </div>
      </div>

      {/* Floating AI Chat for Visitors */}
      <AIChatWidget />
    </div>
  );
};

export default Landing;