import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

const DeliveryHome = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [deliveries, setDeliveries] = useState([]);

  useEffect(() => {
    const fetchDeliveries = async () => {
      try {
        const res = await api.get('/delivery/my_deliveries');
        setDeliveries(res.data);
      } catch (err) {
        console.error('Failed to fetch deliveries');
      }
    };
    fetchDeliveries();
  }, []);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="bg-white/80 p-6 rounded-xl shadow border border-white/50 mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Welcome, {user.username}!</h1>
        <p className="text-gray-600">Manage your deliveries and view your feedback here.</p>
      </div>

      {/* Active Deliveries Section */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h2 className="text-2xl font-bold mb-4 text-gray-800">Active Deliveries</h2>
        {deliveries.length === 0 ? (
          <p className="text-gray-500 italic">You have no active deliveries.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {deliveries.map(delivery => (
              <div key={delivery.id} className="bg-gray-50 p-4 rounded-lg border">
                <h3 className="font-bold text-lg text-gray-800">Order #{delivery.order_id}</h3>
                <p className="text-gray-600">Status: {delivery.status}</p>
                <span className="text-sm text-gray-500">Customer: {delivery.customer_name}</span>
              </div>
            ))}
          </div>
        )}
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