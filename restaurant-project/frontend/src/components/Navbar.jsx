import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';

// Navbar component displays navigation links based on user role and login status.
// It listens for changes in localStorage to keep the user state up-to-date across tabs and after wallet updates.

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  // Use state for user and keep it synced with localStorage
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));

  // Listen for localStorage changes (cross-tab and same-tab)
  useEffect(() => {
    const handleStorageChange = () => {
      setUser(JSON.parse(localStorage.getItem('user')));
    };

    window.addEventListener('storage', handleStorageChange);
    const interval = setInterval(handleStorageChange, 1000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  return (
    <nav className="bg-glass-white backdrop-blur-md border-b border-white/20 sticky top-0 z-50 px-6 py-4 flex justify-between items-center shadow-sm">
      <Link to="/" className="text-2xl font-bold text-gray-800 tracking-tight">
        W Restaurant
      </Link>

      <div className="flex gap-6 items-center">
        {!user ? (
          // Visitor Links
          <>
            <Link to="/" className="hover:text-primary-red transition">Home</Link>
            {/* FIX: Add Menu link for Visitors */}
            <Link to="/menu" className="hover:text-primary-red transition">Menu</Link>
            <Link to="/login" className="bg-primary-red text-white px-5 py-2 rounded-full font-semibold hover:bg-red-700 transition">
              Log In
            </Link>
          </>
        ) : (
          // Logged In Links
          <>
            {/* Customer/VIP Links */}
            {(user.role === 'customer' || user.role === 'vip') && (
              <>
                <Link to="/customer" className="hover:text-primary-red">Dashboard</Link>
                {/* FIX: Update link to match the new public route */}
                <Link to="/menu" className="hover:text-primary-red">Menu</Link>
                <Link to="/customer/wallet" className="hover:text-primary-red">Wallet: ${user.wallet?.toFixed(2) || '0.00'}</Link>
                <Link to="/customer/feedback" className="hover:text-primary-red">Feedback</Link>
              </>
            )}

            {/* Chef Links */}
            {(user.role === 'chef' || user.role === 'demoted_chef') && (
              <>
                <Link to="/chef" className="hover:text-primary-red">Dashboard</Link>
                <Link to="/staff/kb" className="hover:text-primary-red">Brain 🧠</Link>
                <Link to="/chef/feedback" className="hover:text-primary-red">Feedback</Link>
              </>
            )}

            {/* Delivery Links */}
            {(user.role === 'delivery' || user.role === 'demoted_delivery') && (
              <>
                <Link to="/delivery" className="hover:text-primary-red">Dashboard</Link>
                <Link to="/staff/kb" className="hover:text-primary-red">Brain 🧠</Link>
                <Link to="/delivery/feedback" className="hover:text-primary-red">Feedback</Link>
              </>
            )}

            {/* Manager Link */}
            {user.role === 'manager' && (
                <>
                <Link to="/manager" className="hover:text-primary-red">Manager Portal</Link>
                <Link to="/staff/kb" className="hover:text-primary-red">Brain 🧠</Link>
                </>
            )}

            {/* Forum Link - Available to ALL logged-in users */}
            <Link to="/forum" className="hover:text-primary-red">Forum</Link>

            <div className="h-6 w-px bg-gray-300 mx-2"></div>
            
            <div className="flex items-center gap-3">
                <div className="flex flex-col items-end">
                    <span className="text-sm font-semibold">{user.username}</span>
                    <Link to="/settings" className="text-xs text-blue-600 hover:underline">Settings</Link>
                </div>
                <img 
                    src={user.profile_pic || "https://cdn-icons-png.flaticon.com/512/847/847969.png"} 
                    alt="Profile" 
                    className="w-10 h-10 rounded-full border border-gray-300 object-cover"
                />
            </div>

            <button onClick={handleLogout} className="text-red-600 font-bold hover:underline">
              Logout
            </button>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;