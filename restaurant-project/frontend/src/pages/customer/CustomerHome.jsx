import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import WarningBadge from '../../components/WarningBadge';

const CustomerHome = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [history, setHistory] = useState([]);
  const [showAll, setShowAll] = useState(false); // NEW
  const [warnings, setWarnings] = useState([]); // ✅ NEW
const handleRate = async (dishId, dishName) => {
    const rating = prompt(`Rate ${dishName} (1-5 stars):`);
    if (!rating) return;
    
    // FIX: Ensure it is a whole number
    if (rating.includes('.') || rating.includes(',')) {
      alert("Please enter a whole number (no decimals).");
      return;
    }

    const score = parseInt(rating);
    if (isNaN(score) || score < 1 || score > 5) {
      alert("Please enter a number between 1 and 5");
      return;
    }

    // NEW: Ask for a text review
    const comment = prompt("Write a brief review (optional):");

    try {
      await api.post('/orders/rate_dish', { 
        dish_id: dishId, 
        rating: score,
        comment: comment // Send comment to backend
      });
      alert("Rating and review submitted!");
    } catch (err) {
      alert("Failed to submit rating: " + (err.response?.data?.error || "Unknown error"));
    }
  };
  
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [histRes, warnRes] = await Promise.all([
          api.get('/orders/history'),
          api.get('/orders/warnings')
        ]);
        setHistory(histRes.data);
        setWarnings(warnRes.data);
      } catch (err) {
        console.error("Failed to fetch data");
      }
    };
    fetchData();
  }, []);

  // fix wrong warning limit shown for vip
  let max_warnings = 3;
  if (user.role === 'vip') {max_warnings = 2;}

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header Section */}
      <div className="bg-glass-white backdrop-blur-md p-8 rounded-2xl shadow-lg border border-white/40 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Welcome back, {user.username}!</h1>
          <p className="text-gray-600 mt-2">Here is what's happening with your account.</p>
        </div>
        <div className="text-right">
          {user.role === 'vip' && (
            <div className="flex flex-col items-end gap-1 mb-2">
              <span className="bg-yellow-100 text-yellow-800 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide border border-yellow-200 shadow-sm inline-block">
                ⭐ VIP Member
              </span>
              <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded border border-green-200">
                🚚 Next Free Delivery in: {3 - ((user.vip_orders_count || 0) % 3)} orders
              </span>
            </div>
          )}
          <WarningBadge count={user.warnings} max_warnings={max_warnings} />
        </div>
        {/* ✅ NEW: Warning Details Section */}
      {warnings.length > 0 && (
        <div className="bg-red-50 border border-red-200 p-6 rounded-xl animate-fade-in">
          <h2 className="text-xl font-bold text-red-800 mb-4 flex items-center gap-2">
            ⚠️ Active Account Warnings
          </h2>
          <div className="space-y-3">
            {warnings.map(warn => (
              <div key={warn.id} className="bg-white p-3 rounded-lg border border-red-100 shadow-sm flex justify-between items-center">
                <div>
                  <p className="font-bold text-gray-800">{warn.reason}</p>
                  <p className="text-xs text-gray-500">Date: {warn.date}</p>
                </div>
                <span className="bg-red-100 text-red-800 text-xs font-bold px-3 py-1 rounded-full">
                  +{warn.weight} Warning{warn.weight > 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
          <p className="text-sm text-red-600 mt-4 italic">
            * Warning limit reached? Your account will be automatically deregistered.
          </p>
        </div>
      )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Quick Actions */}
        <div className="bg-white/80 p-6 rounded-xl shadow border border-white/50">
          <h2 className="text-xl font-bold mb-4 text-gray-800">Quick Actions</h2>
          <div className="space-y-3">
            <Link to="/menu" className="block w-full text-center bg-primary-red text-white py-2 rounded-lg font-bold hover:bg-red-700 transition">
              Order Food
            </Link>
            <Link to="/customer/wallet" className="block w-full text-center bg-white border border-gray-300 text-gray-700 py-2 rounded-lg font-semibold hover:bg-gray-50 transition">
              Add Funds (${user.wallet.toFixed(2)})
            </Link>
            <Link to="/forum" className="block w-full text-center bg-blue-50 text-blue-700 py-2 rounded-lg font-semibold hover:bg-blue-100 transition">
              Discussion Forum
            </Link>
            <Link to="/customer/file-feedback" className="block w-full text-center bg-purple-50 text-purple-700 py-2 rounded-lg font-semibold hover:bg-purple-100 transition">
              📋⭐ Give Feedback
            </Link>
          </div>
        </div>

        {/* Recent Orders */}
        <div className="col-span-2 bg-white/80 p-6 rounded-xl shadow border border-white/50">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-800">Order History</h2>
            {/* ✅ NEW: Toggle Button */}
            {history.length > 3 && (
              <button 
                onClick={() => setShowAll(!showAll)}
                className="text-sm text-blue-600 hover:underline font-semibold"
              >
                {showAll ? 'Show Less' : 'Show All'}
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="text-gray-500 italic">No recent orders found.</p>
          ) : (
            <div className="space-y-3">
              {/* ✅ NEW: Slice based on state */}
              {history.slice(0, showAll ? history.length : 3).map(order => (
                <div key={order.id} className="flex justify-between items-center p-3 bg-gray-50 rounded border">
                  <div>
                    <span className="font-bold text-gray-800">Order #{order.id}</span>
                    <span className={`ml-3 text-xs px-2 py-0.5 rounded ${order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                      {order.status}
                    </span>
                      <div className="text-sm text-gray-500 mt-1 space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span>• {item.name}</span>
                          <button 
                            onClick={() => handleRate(item.id, item.name)}
                            className="text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded hover:bg-yellow-200 border border-yellow-300"
                          >
                            Rate ⭐
                          </button>
                        </div>
                      ))}
                    </div>                  </div>
                  <span className="font-bold">${order.total.toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerHome;
