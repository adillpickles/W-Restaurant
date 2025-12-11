import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';

const ChefHome = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [dishes, setDishes] = useState([]);
  const [newDish, setNewDish] = useState({ 
    name: '', 
    price: '', 
    ingredients: '', 
    description: '', 
    image_url: '',
    is_vip_only: false //  NEW
  });
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => {
    fetchDishes();
  }, []);

  const fetchDishes = async () => {
    try {
      const res = await api.get('/staff/my_menu');
      setDishes(res.data);
    } catch (err) {
      console.error('Failed to fetch dishes:', err);
    }
  };

  const handleGenerateAI = async () => {
    if (!newDish.ingredients) {
      alert("Please enter ingredients first.");
      return;
    }
    setLoadingAI(true);
    try {
      const res = await api.post('/staff/generate_ai_description', { ingredients: newDish.ingredients });
      setNewDish({ ...newDish, description: res.data.suggested_description });
    } catch (err) {
      alert('AI Generation Failed');
    } finally {
      setLoadingAI(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/staff/add_dish', newDish);
      setNewDish({ name: '', price: '', ingredients: '', description: '', image_url: '', is_vip_only: false });
      fetchDishes();
      alert('Dish added to menu!');
    } catch (err) {
      alert('Failed to add dish: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  // FIX: Disable Dish Function
  const handleDisable = async (dishId) => {
    if (!window.confirm("Are you sure you want to remove this dish from the menu?")) return;

    try {
      await api.delete(`/staff/remove_dish/${dishId}`);
      alert("Dish removed.");
      fetchDishes(); // Refresh list
    } catch (err) {
      alert("Failed to remove dish.");
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="bg-white/80 p-6 rounded-xl shadow border border-white/50 mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Welcome, Chef {user.username}!</h1>
          <p className="text-gray-600">Manage your dishes and view your feedback here.</p>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ✅ NEW: Add Dish Form */}
        <div className="bg-white p-6 rounded-xl shadow-lg lg:col-span-1 h-fit">
          <h2 className="text-xl font-bold mb-4 text-gray-800">➕ New Dish Creation</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Dish Name</label>
              <input 
                required 
                className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" 
                placeholder="e.g., Truffle Pasta"
                value={newDish.name} 
                onChange={e => setNewDish({...newDish, name: e.target.value})} 
              />
            </div>
            
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Price ($)</label>
              <input 
                required 
                type="number" 
                step="0.01"
                className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" 
                placeholder="22.50"
                value={newDish.price} 
                onChange={e => setNewDish({...newDish, price: e.target.value})} 
              />
            </div>
            
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Ingredients</label>
              <textarea 
                required 
                className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" 
                rows="3"
                placeholder="e.g. Salmon, Lemon, Dill..."
                value={newDish.ingredients} 
                onChange={e => setNewDish({...newDish, ingredients: e.target.value})} 
              />
            </div>
            
            <button 
              type="button" 
              onClick={handleGenerateAI} 
              disabled={loadingAI}
              className="w-full bg-purple-600 text-white py-2 rounded-lg font-bold hover:bg-purple-700 transition flex justify-center items-center gap-2 disabled:opacity-50"
            >
              {loadingAI ? 'Generating...' : '✨ Generate Description with AI'}
            </button>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Description</label>
              <textarea 
                required 
                className="w-full border border-gray-300 p-3 rounded-lg bg-gray-50 focus:ring-2 focus:ring-purple-500 outline-none" 
                rows="3"
                placeholder="AI-generated or write your own..."
                value={newDish.description} 
                onChange={e => setNewDish({...newDish, description: e.target.value})} 
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Image URL (Optional)</label>
              <input 
                type="url"
                className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none" 
                placeholder="https://example.com/image.jpg"
                value={newDish.image_url} 
                onChange={e => setNewDish({...newDish, image_url: e.target.value})} 
              />
            </div>
            
            <div className="flex items-center gap-2 mb-4">
              <input 
                type="checkbox"
                id="vipOnly"
                checked={newDish.is_vip_only}
                onChange={e => setNewDish({...newDish, is_vip_only: e.target.checked})}
                className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500"
              />
              <label htmlFor="vipOnly" className="text-gray-700 font-bold">
                🔒 VIP Only Dish?
              </label>
            </div>

            <button 
              type="submit"
              className="w-full bg-green-600 text-white py-3 rounded-lg font-bold hover:bg-green-700 transition shadow-lg"
            >
              ➕ Add to Menu
            </button>
          </form>
        </div>

        {/* ✅ PRESERVED: My Dishes Section */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-2xl font-bold text-gray-800">🍽️ My Active Menu</h2>
          {dishes.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">You haven't created any dishes yet.</p>
              <p className="text-gray-400 text-sm mt-2">Use the form on the left to add your first dish!</p>
            </div>
          ) : (
            dishes.map(dish => (
              <div key={dish.id} className="bg-white p-6 rounded-xl shadow border border-gray-200 flex justify-between items-start hover:shadow-lg transition">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                    {dish.name}
                    {/* ✅ NEW: VIP Badge */}
                    {dish.is_vip_only && (
                        <span className="bg-yellow-100 text-yellow-800 text-xs px-2 py-1 rounded-full border border-yellow-300">
                            🔒 VIP Only
                        </span>
                    )}
                  </h3>
                  <p className="text-gray-500 text-sm mt-1 mb-3">{dish.description}</p>
                  <div className="flex gap-4 text-sm">
                    <span className="font-bold text-green-700">${dish.price}</span>
                    <span className={`font-bold ${dish.rating < 2 ? 'text-red-600' : 'text-blue-600'}`}>
                      Rating: {dish.rating.toFixed(1)} ⭐
                    </span>
                  </div>
                </div>
                
                {/* FIX: Add Disable Button */}
                <button 
                  onClick={() => handleDisable(dish.id)}
                  className="ml-4 text-red-500 hover:text-red-700 font-bold border border-red-200 hover:bg-red-50 px-3 py-1 rounded text-sm transition"
                >
                  Disable
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ✅ PRESERVED: Feedback Section */}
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