import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import WarningBadge from '../../components/WarningBadge';
import Modal from '../../components/Modal'; // ✅ Import Modal

const CustomerHome = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [history, setHistory] = useState([]);
  const [showAll, setShowAll] = useState(false); // NEW
  const [warnings, setWarnings] = useState([]); 
  // ✅ NEW: State for Rating Modal
  const [rateModal, setRateModal] = useState({ isOpen: false, type: '', targetId: null, orderId: null, name: '' });
  const [rateForm, setRateForm] = useState({ score: 5, comment: '' });

  const openRateModal = (type, targetId, orderId, name) => {
    setRateModal({ isOpen: true, type, targetId, orderId, name });
    setRateForm({ score: 5, comment: '' });
  };

  const submitRating = async () => {
    const endpoint = rateModal.type === 'DISH' ? '/orders/rate_dish' : '/orders/rate_driver';
    const payload = {
      order_id: rateModal.orderId,
      rating: parseInt(rateForm.score),
      comment: rateForm.comment
    };

    if (rateModal.type === 'DISH') {
      payload.dish_id = rateModal.targetId;
    }

    try {
      await api.post(endpoint, payload);
      alert(`${rateModal.type === 'DISH' ? 'Dish' : 'Driver'} rated successfully!`);
      setRateModal({ ...rateModal, isOpen: false });
    } catch (err) {
      alert("Failed: " + (err.response?.data?.error || "Error"));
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
      </div>
      
      {/* Warning Details Section */}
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
            {/* Toggle Button */}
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
              {/* Slice based on state */}
              {history.slice(0, showAll ? history.length : 3).map(order => (
                <div key={order.id} className="flex flex-col p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex justify-between items-center mb-2">
                    <div>
                        <span className="font-bold text-gray-800">Order #{order.id}</span>
                        <span className={`ml-3 text-xs px-2 py-0.5 rounded ${order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                        {order.status}
                        </span>
                    </div>
                    <span className="font-bold">${order.total.toFixed(2)}</span>
                  </div>

                  <div className="text-sm text-gray-600 space-y-2 pl-2 border-l-2 border-gray-300">
                      {/* List Items with Rate Buttons */}
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span>• {item.name}</span>
                          {order.status === 'DELIVERED' && (
                              <button 
                                onClick={() => openRateModal('DISH', item.id, order.id, item.name)}
                                className="text-xs bg-white text-yellow-700 px-2 py-1 rounded border border-yellow-300 hover:bg-yellow-50"
                              >
                                Rate Chef ⭐
                              </button>
                          )}
                        </div>
                      ))}
                  </div>

                  {/* Rate Driver Button */}
                  {order.status === 'DELIVERED' && (
                      <div className="mt-3 pt-3 border-t flex justify-end">
                          <button 
                            onClick={() => openRateModal('DRIVER', null, order.id, 'Delivery Driver')}
                            className="text-xs bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-bold hover:bg-blue-200 transition"
                          >
                            🚚 Rate Driver
                          </button>
                      </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      
      {/* RATING MODAL */}
      <Modal isOpen={rateModal.isOpen} onClose={() => setRateModal({ ...rateModal, isOpen: false })} title={`Rate ${rateModal.name}`}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-700">Score (1-5)</label>
            <select 
              className="w-full border p-2 rounded"
              value={rateForm.score}
              onChange={e => setRateForm({...rateForm, score: e.target.value})}
            >
              <option value="5">5 - Excellent ⭐⭐⭐⭐⭐</option>
              <option value="4">4 - Good ⭐⭐⭐⭐</option>
              <option value="3">3 - Average ⭐⭐⭐</option>
              <option value="2">2 - Poor ⭐⭐</option>
              <option value="1">1 - Terrible ⭐</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700">Comment (Optional)</label>
            <textarea 
              className="w-full border p-2 rounded"
              rows="3"
              placeholder="Tell us more..."
              value={rateForm.comment}
              onChange={e => setRateForm({...rateForm, comment: e.target.value})}
            />
          </div>
          <button 
            onClick={submitRating}
            className="w-full bg-green-600 text-white py-2 rounded font-bold hover:bg-green-700"
          >
            Submit Rating
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default CustomerHome;