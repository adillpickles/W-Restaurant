import React, { useState, useEffect } from 'react';
import api from '../../api';

const ChefDashboard = () => {
  const [menu, setMenu] = useState([]);
  const [newDish, setNewDish] = useState({ name: '', price: '', ingredients: '', description: '', image_url: '' });
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => {
    fetchMenu();
  }, []);

  const fetchMenu = async () => {
    const res = await api.get('/staff/my_menu');
    setMenu(res.data);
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
    fetchMenu();
    alert('Dish added to menu!');
  };

  return (
    <div className="p-8 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
      
      {/* 1. Add Dish Form */}
      <div className="bg-white p-6 rounded-2xl shadow-xl lg:col-span-1 h-fit">
        <h2 className="text-xl font-bold mb-4 text-gray-800">New Dish Creation</h2>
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

      {/* 2. My Menu */}
      <div className="lg:col-span-2 space-y-6">
        <h2 className="text-2xl font-bold text-gray-800">My Active Menu</h2>
        {menu.map(dish => (
          <div key={dish.id} className="bg-white p-6 rounded-xl shadow border flex justify-between items-start">
            <div>
              <h3 className="text-xl font-bold">{dish.name}</h3>
              <p className="text-gray-500 text-sm mt-1 mb-3">{dish.description}</p>
              <div className="flex gap-4 text-sm">
                <span className="font-bold text-green-700">${dish.price}</span>
                <span className={`font-bold ${dish.rating < 2 ? 'text-red-600' : 'text-blue-600'}`}>Rating: {dish.rating.toFixed(1)} ★</span>
              </div>
            </div>
            <button className="text-red-500 hover:text-red-700 font-bold text-sm">Disable</button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ChefDashboard;