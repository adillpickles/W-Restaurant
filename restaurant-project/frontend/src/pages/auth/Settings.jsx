import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api';

const Settings = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [formData, setFormData] = useState({ username: user.username, password: '' });
  const navigate = useNavigate();

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/update_account', formData);
      alert(res.data.message);
      // Update local storage
      const updatedUser = { ...user, username: res.data.username };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (err) {
      alert(err.response?.data?.error || 'Update failed');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure? This cannot be undone.")) return;
    try {
      await api.delete('/auth/delete_account');
      localStorage.clear();
      navigate('/login');
    } catch (err) { alert("Failed to delete"); }
  };

  return (
    <div className="p-8 max-w-xl mx-auto bg-white rounded-xl shadow-lg mt-10">
      <h1 className="text-2xl font-bold mb-6">Account Settings</h1>
      <form onSubmit={handleUpdate} className="space-y-4">
        <div>
          <label className="block text-sm font-bold mb-1">Username</label>
          <input className="w-full border p-2 rounded" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} />
        </div>
        <div>
          <label className="block text-sm font-bold mb-1">New Password (Optional)</label>
          <input className="w-full border p-2 rounded" type="password" placeholder="******" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
        </div>
        <button className="w-full bg-blue-600 text-white py-2 rounded font-bold hover:bg-blue-700">Update Profile</button>
      </form>
      
      {/* Danger Zone - Only Visible to Customers/VIPs */}
      {(user.role === 'customer' || user.role === 'vip') && (
        <div className="mt-8 pt-8 border-t border-red-200">
          <h3 className="text-red-600 font-bold mb-2">Danger Zone</h3>
          <p className="text-sm text-gray-700 mb-3">Only customers can delete their accounts; employees must be fired by the manager.</p>
          <button onClick={handleDelete} className="text-white bg-red-600 px-4 py-2 rounded font-bold hover:bg-red-700 transition">
             Delete My Account
          </button>
        </div>
      )}
    </div>
  );
};
export default Settings;