import React, { useState, useEffect } from 'react';
import api from '../../api';

const DriverDashboard = () => {
  const [openOrders, setOpenOrders] = useState([]);
  const [myDeliveries, setMyDeliveries] = useState([]);
  const [bidAmount, setBidAmount] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const openRes = await api.get('/delivery/available');
    setOpenOrders(openRes.data);
    const myRes = await api.get('/delivery/my_deliveries');
    setMyDeliveries(myRes.data);
  };

  const submitBid = async (orderId) => {
    await api.post('/delivery/bid', { order_id: orderId, amount: bidAmount });
    alert('Bid Submitted');
    setBidAmount('');
    fetchData(); // Refresh to see if it's still available
  };

  const updateStatus = async (orderId, currentStatus) => {
    let nextStatus = '';
    if (currentStatus === 'ASSIGNED') nextStatus = 'ON_ROUTE';
    else if (currentStatus === 'ON_ROUTE') nextStatus = 'DELIVERED';
    else return;

    await api.post('/delivery/update_status', { order_id: orderId, status: nextStatus });
    fetchData();
  };

  return (
    <div className="p-8 max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8">
      
      {/* 1. Bidding Section */}
      <div className="bg-white p-6 rounded-2xl shadow-xl h-fit">
        <h2 className="text-2xl font-bold mb-4 text-gray-800 border-b pb-2">Open for Bidding</h2>
        {openOrders.length === 0 ? <p className="text-gray-500 italic">No orders available.</p> : (
          <div className="space-y-4">
            {openOrders.map(order => (
              <div key={order.id} className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                <div className="flex justify-between font-bold text-blue-900">
                  <span>Order #{order.id}</span>
                  <span>Est. Total: ${order.total}</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">📍 {order.address}</p>
                <div className="mt-3 flex gap-2">
                  <input 
                    type="number" placeholder="Your Bid ($)" 
                    className="flex-1 border p-2 rounded"
                    value={bidAmount} onChange={e => setBidAmount(e.target.value)}
                  />
                  <button 
                    onClick={() => submitBid(order.id)}
                    className="bg-blue-600 text-white px-4 py-2 rounded font-bold hover:bg-blue-700"
                  >
                    Bid
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. My Active Deliveries */}
      <div className="bg-white p-6 rounded-2xl shadow-xl h-fit">
        <h2 className="text-2xl font-bold mb-4 text-gray-800 border-b pb-2">My Active Jobs</h2>
        {myDeliveries.length === 0 ? <p className="text-gray-500 italic">No active deliveries.</p> : (
          <div className="space-y-4">
            {myDeliveries.map(job => (
              <div key={job.id} className="p-4 bg-green-50 rounded-lg border border-green-100">
                <div className="flex justify-between font-bold text-green-900">
                  <span>Order #{job.id}</span>
                  <span className="bg-green-200 px-2 py-0.5 rounded text-xs">{job.status}</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">📍 {job.address}</p>
                <p className="text-sm font-bold mt-2">Payout: ${job.pay}</p>
                
                {job.status !== 'DELIVERED' && (
                  <button 
                    onClick={() => updateStatus(job.id, job.status)}
                    className="mt-3 w-full bg-green-600 text-white py-2 rounded font-bold hover:bg-green-700"
                  >
                    {job.status === 'ASSIGNED' ? 'Start Delivery (Go On Route)' : 'Mark Delivered'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default DriverDashboard;