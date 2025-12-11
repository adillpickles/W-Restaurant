import React, { useState, useEffect } from 'react';
import api from '../../api';
import Modal from '../../components/Modal'; // ✅ Import Modal

const ChefDashboard = () => {
  const [menu, setMenu] = useState([]);
  const [kitchenOrders, setKitchenOrders] = useState([]);
  const [newDish, setNewDish] = useState({ name: '', price: '', ingredients: '', description: '', image_url: '' });
  const [loadingAI, setLoadingAI] = useState(false);
  // ✅ NEW: Profile State
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profile, setProfile] = useState({ specialty: '', bio: '' });
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));

  useEffect(() => {
    fetchData();
    // Poll for new orders every 5 seconds
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [menuRes, orderRes] = await Promise.all([
        api.get('/staff/my_menu'),
        api.get('/staff/kitchen_orders')
      ]);
      setMenu(menuRes.data);
      setKitchenOrders(orderRes.data);
    } catch (err) {
      console.error("Fetch failed");
    }
  };

  const handleGenerateAI = async () => {
    if (!newDish.ingredients) return alert("Please enter ingredients first.");
    setLoadingAI(true);
    try {
      const res = await api.post('/staff/generate_ai_description', { ingredients: newDish.ingredients });
      setNewDish({ ...newDish, description: res.data.suggested_description });
    } catch (err) {
      alert('AI Generation Failed');
    }
    setLoadingAI(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post('/staff/add_dish', newDish);
    setNewDish({ name: '', price: '', ingredients: '', description: '', image_url: '' });
    fetchData();
    alert('Dish added to menu!');
  };

  const toggleAvailability = async (dishId) => {
    await api.post(`/staff/toggle_availability/${dishId}`);
    fetchData();
  };

  const handleUpdateProfile = async () => {
    try {
      await api.post('/staff/update_profile', profile);
      alert("Profile updated!");
      setShowProfileModal(false);
    } catch (err) {
      alert("Failed to update profile");
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header with Profile Button */}
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-md">
        <h1 className="text-2xl font-bold text-gray-800">Welcome, Chef {user?.username}</h1>
        <button 
          onClick={() => setShowProfileModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-blue-700 transition"
        >
          ✏️ Edit My Bio
        </button>
      </div>
      
      {/* 🔥 KITCHEN MONITOR SECTION */}
      <div className="bg-gray-900 text-white p-6 rounded-2xl shadow-2xl border border-gray-700">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            🔥 Live Kitchen Monitor <span className="text-sm bg-red-600 px-2 py-1 rounded-full animate-pulse">LIVE</span>
          </h2>
          <span className="text-gray-400 text-sm">{kitchenOrders.length} Active Orders</span>
        </div>
        
        {kitchenOrders.length === 0 ? (
          <div className="text-center py-8 text-gray-500 italic bg-gray-800 rounded-xl border border-gray-700">
            No active orders right now. Time to prep! 🔪
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {kitchenOrders.map(order => (
              <div key={order.order_id} className="bg-gray-800 p-4 rounded-xl border border-gray-600 relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-yellow-500 text-black text-xs font-bold px-2 py-1 rounded-bl">
                  {order.status}
                </div>
                <h3 className="font-bold text-lg text-yellow-400 mb-2">Order #{order.order_id}</h3>
                <p className="text-xs text-gray-400 mb-3">Time: {order.created_at}</p>
                <ul className="space-y-1">
                  {order.items.map((item, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <span className="text-green-400">✔</span> {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* 1. Add Dish Form */}
        <div className="bg-white p-6 rounded-2xl shadow-xl lg:col-span-1 h-fit">
          <h2 className="text-xl font-bold mb-4 text-gray-800">➕ Add New Dish</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Dish Name</label>
              <input 
                required className="w-full border p-2 rounded" 
                value={newDish.name} onChange={e => setNewDish({...newDish, name: e.target.value})} 
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Price ($)</label>
              <input 
                required type="number" className="w-full border p-2 rounded" 
                value={newDish.price} onChange={e => setNewDish({...newDish, price: e.target.value})} 
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Ingredients</label>
              <textarea 
                required className="w-full border p-2 rounded" rows="3"
                placeholder="e.g. Salmon, Lemon, Dill..."
                value={newDish.ingredients} onChange={e => setNewDish({...newDish, ingredients: e.target.value})} 
              />
            </div>
            
            <button type="button" onClick={handleGenerateAI} disabled={loadingAI}
              className="w-full bg-purple-600 text-white py-2 rounded font-bold hover:bg-purple-700 transition flex justify-center items-center gap-2">
              {loadingAI ? 'Generating...' : '✨ Generate Description with AI'}
            </button>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Description</label>
              <textarea 
                required className="w-full border p-2 rounded bg-gray-50" rows="3"
                value={newDish.description} onChange={e => setNewDish({...newDish, description: e.target.value})} 
              />
            </div>
            
            <button className="w-full bg-green-600 text-white py-3 rounded font-bold hover:bg-green-700 transition shadow-lg">
              Add to Menu
            </button>
          </form>
        </div>

        {/* 2. My Menu (With Availability Toggles) */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-2xl font-bold text-gray-800">📋 Menu Management</h2>
          {menu.map(dish => (
            <div key={dish.id} className={`p-6 rounded-xl shadow border flex justify-between items-start transition ${dish.is_active ? 'bg-white border-green-200' : 'bg-gray-100 border-gray-300 opacity-75'}`}>
              <div>
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                  {dish.name}
                  {!dish.is_active && <span className="bg-gray-600 text-white text-xs px-2 py-1 rounded">SOLD OUT</span>}
                  {dish.is_active && <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded">ACTIVE</span>}
                </h3>
                <p className="text-gray-500 text-sm mt-1 mb-3">{dish.description}</p>
                <div className="flex gap-4 text-sm">
                  <span className="font-bold text-green-700">${dish.price}</span>
                  <span className={`font-bold ${dish.rating < 2 ? 'text-red-600' : 'text-blue-600'}`}>Rating: {dish.rating.toFixed(1)} ★</span>
                </div>
              </div>
              
              <button 
                onClick={() => toggleAvailability(dish.id)}
                className={`px-4 py-2 rounded font-bold text-sm transition shadow-sm ${
                  dish.is_active 
                    ? 'bg-red-100 text-red-700 hover:bg-red-200 border border-red-300' 
                    : 'bg-green-100 text-green-700 hover:bg-green-200 border border-green-300'
                }`}
              >
                {dish.is_active ? '⛔ Mark Sold Out' : '✅ Mark Available'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Profile Modal */}
      <Modal isOpen={showProfileModal} onClose={() => setShowProfileModal(false)} title="Edit Public Profile">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-700">Culinary Specialty</label>
            <input 
              className="w-full border p-2 rounded"
              placeholder="e.g. Italian, Sushi, Pastry"
              value={profile.specialty}
              onChange={e => setProfile({...profile, specialty: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700">Chef Bio</label>
            <textarea 
              className="w-full border p-2 rounded"
              rows="4"
              placeholder="Tell customers about your philosophy..."
              value={profile.bio}
              onChange={e => setProfile({...profile, bio: e.target.value})}
            />
          </div>
          <button 
            onClick={handleUpdateProfile}
            className="w-full bg-blue-600 text-white py-2 rounded font-bold hover:bg-blue-700"
          >
            Save Profile
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default ChefDashboard;