import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

const ChefHome = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [dishes, setDishes] = useState([]);

  useEffect(() => {
    const fetchDishes = async () => {
      try {
        const res = await api.get('/staff/my_dishes');
        setDishes(res.data);
      } catch (err) {
        console.error('Failed to fetch dishes');
      }
    };
    fetchDishes();
  }, []);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="bg-white/80 p-6 rounded-xl shadow border border-white/50 mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Welcome, Chef {user.username}!</h1>
        <p className="text-gray-600">Manage your dishes and view your feedback here.</p>
      </div>

      {/* Dishes Section */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h2 className="text-2xl font-bold mb-4 text-gray-800">My Dishes</h2>
        {dishes.length === 0 ? (
          <p className="text-gray-500 italic">You have not created any dishes yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dishes.map(dish => (
              <div key={dish.id} className="bg-gray-50 p-4 rounded-lg border">
                <h3 className="font-bold text-lg text-gray-800">{dish.name}</h3>
                <p className="text-gray-600">{dish.description}</p>
                <span className="text-sm text-gray-500">Price: ${dish.price.toFixed(2)}</span>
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
            to="/chef/file-feedback"
            className="bg-purple-600 text-white p-4 rounded-lg text-center font-bold hover:bg-purple-700 transition"
          >
            📋 File Feedback
          </Link>
          <Link
            to="/chef/feedback"
            className="bg-blue-600 text-white p-4 rounded-lg text-center font-bold hover:bg-blue-700 transition"
          >
            📥 View My Feedback
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ChefHome;