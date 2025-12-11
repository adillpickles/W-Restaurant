import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

const DeliveryHome = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [openOrders, setOpenOrders] = useState([]);
  const [myDeliveries, setMyDeliveries] = useState([]);
  const [bidAmount, setBidAmount] = useState({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [openRes, myRes] = await Promise.all([
        api.get('/delivery/available'),
        api.get('/delivery/my_deliveries')
      ]);
      setOpenOrders(openRes.data);
      setMyDeliveries(myRes.data);
    } catch (err) {
      console.error('Failed to fetch deliveries:', err);
    }
  };

  const submitBid = async (orderId) => {
    const amount = bidAmount[orderId];
    if (!amount || parseFloat(amount) <= 0) {
      alert('Please enter a valid bid amount');
      return;
    }

    try {
      await api.post('/delivery/bid', { order_id: orderId, amount: parseFloat(amount) });
      alert('Bid Submitted! Waiting for manager approval.');
      setBidAmount({ ...bidAmount, [orderId]: '' });
      fetchData();
    } catch (err) {
      alert('Failed to submit bid: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  const updateStatus = async (orderId, currentStatus) => {
    let nextStatus = '';
    // if (currentStatus === 'ASSIGNED') nextStatus = 'ON_ROUTE'; // OLD FLOW
    if (currentStatus === 'ASSIGNED') nextStatus = 'ON_ROUTE'; // Fallback
    if (currentStatus === 'READY') nextStatus = 'ON_ROUTE'; // Correct Flow
    else if (currentStatus === 'ON_ROUTE') nextStatus = 'DELIVERED';
    else return;

    try {
      await api.post('/delivery/update_status', { order_id: orderId, status: nextStatus });
      fetchData();
    } catch (err) {
      alert('Failed to update status: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };
  // FIX: Separate active jobs from history
  const activeJobs = myDeliveries.filter(job => job.status !== 'DELIVERED');
  const pastJobs = myDeliveries.filter(job => job.status === 'DELIVERED');

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="bg-white/80 p-6 rounded-xl shadow border border-white/50 mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Welcome, {user.username}!</h1>
          <p className="text-gray-600">Manage your deliveries and view your feedback here.</p>
        </div>
        <div className="text-right space-y-1">
          <div className="bg-green-100 text-green-800 px-4 py-1 rounded-full font-bold inline-block">
            💰 Salary: ${user.salary?.toLocaleString()}
          </div>
          <div className="bg-blue-100 text-blue-800 px-4 py-1 rounded-full font-bold inline-block ml-2">
            ⭐ Rating: {user.rating?.toFixed(1)}
          </div>
          {user.warnings > 0 && (
            <div className="bg-red-100 text-red-800 px-4 py-1 rounded-full font-bold inline-block ml-2">
              ⚠️ Warnings: {user.warnings}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Bidding Section */}
        <div className="bg-white p-6 rounded-xl shadow-lg h-fit">
          <h2 className="text-2xl font-bold mb-4 text-gray-800 border-b pb-2">🚗 Open for Bidding</h2>
          {openOrders.length === 0 ? (
            <p className="text-gray-500 italic">No orders available for bidding.</p>
          ) : (
            <div className="space-y-4">
              {openOrders.map(order => (
                <div key={order.id} className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="flex justify-between font-bold text-blue-900 mb-2">
                    <span>Order #{order.id}</span>
                    <span>Total: ${order.total.toFixed(2)}</span>
                  </div>
                  <p className="text-sm text-gray-700 mb-1">
                    <strong>Customer:</strong> {order.customer}
                  </p>
                  <p className="text-sm text-gray-600 mb-3">📍 {order.address}</p>
                  <div className="flex gap-2">
                    <input 
                      type="number" 
                      step="0.01"
                      placeholder="Your Bid ($)" 
                      className="flex-1 border border-gray-300 p-2 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      value={bidAmount[order.id] || ''}
                      onChange={e => setBidAmount({ ...bidAmount, [order.id]: e.target.value })}
                    />
                    <button 
                      onClick={() => submitBid(order.id)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-blue-700 transition"
                    >
                      Submit Bid
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Active Jobs & History */}
        <div className="space-y-8">
          
          {/* Active Jobs Section */}
          <div className="bg-white p-6 rounded-xl shadow-lg h-fit">
            <h2 className="text-2xl font-bold mb-4 text-gray-800 border-b pb-2">📦 My Active Jobs</h2>
            {activeJobs.length === 0 ? (
              <p className="text-gray-500 italic">No active deliveries.</p>
            ) : (
              <div className="space-y-4">
                {activeJobs.map(job => (
                  <div key={job.id} className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex justify-between font-bold text-green-900 mb-2">
                      <span>Order #{job.id}</span>
                      <span className="bg-yellow-200 px-2 py-1 rounded text-xs">{job.status}</span>
                    </div>
                    <p className="text-sm text-gray-600 mb-1">📍 {job.address}</p>
                    <p className="text-sm font-bold text-green-700 mb-3">Payout: ${job.pay.toFixed(2)}</p>
                    
                    {job.status === 'ASSIGNED' && (
                        <div className="text-center p-2 bg-yellow-100 text-yellow-800 rounded text-sm font-bold">
                            ⏳ Waiting for Kitchen...
                        </div>
                    )}
                    
                    {job.status === 'READY' && (
                        <button 
                          onClick={() => updateStatus(job.id, job.status)}
                          className="w-full bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700 transition animate-pulse"
                        >
                          🚗 Pickup & Start Route
                        </button>
                    )}

                    {job.status === 'ON_ROUTE' && (
                        <button 
                          onClick={() => updateStatus(job.id, job.status)}
                          className="w-full bg-green-600 text-white py-2 rounded-lg font-bold hover:bg-green-700 transition"
                        >
                          ✅ Mark Delivered
                        </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* History Section */}
          <div className="bg-white p-6 rounded-xl shadow-lg h-fit opacity-75">
            <h2 className="text-xl font-bold mb-4 text-gray-600 border-b pb-2">📜 Delivery History</h2>
            {pastJobs.length === 0 ? (
              <p className="text-gray-500 italic">No completed deliveries yet.</p>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                {pastJobs.map(job => (
                  <div key={job.id} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex justify-between text-sm">
                      <span className="font-bold text-gray-700">Order #{job.id}</span>
                      <span className="text-green-600 font-bold">+${job.pay.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Delivered to: {job.address}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Feedback Section */}
      <div className="mt-8 bg-white p-6 rounded-xl shadow-lg">
        <h2 className="text-2xl font-bold mb-4 text-gray-800">Customer Feedback</h2>
        <div className="grid grid-cols-2 gap-4">
          <Link
            to="/delivery/file-feedback"
            className="bg-purple-600 text-white p-4 rounded-lg text-center font-bold hover:bg-purple-700 transition"
          >
            📋 File Feedback
          </Link>
          <Link
            to="/delivery/feedback"
            className="bg-blue-600 text-white p-4 rounded-lg text-center font-bold hover:bg-blue-700 transition"
          >
            📥 View My Feedback
          </Link>
        </div>
      </div>
    </div>
  );
};

export default DeliveryHome;