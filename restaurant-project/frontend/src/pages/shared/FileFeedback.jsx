import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api';

const FileFeedback = () => {
  const [feedbackType, setFeedbackType] = useState('complaint'); // 'complaint' or 'compliment'
  const [users, setUsers] = useState([]);
  const [formData, setFormData] = useState({
    target_id: '',
    description: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    fetchUsers();
  }, []);

  // ✅ REPLACED: Use new endpoint for customers/vip
  const fetchUsers = async () => {
    try {
      if (user.role === 'customer' || user.role === 'vip') {
        // Customers use the new /feedback/available_staff endpoint
        const res = await api.get('/feedback/available_staff');
        setUsers(res.data);
      } else if (user.role === 'chef' || user.role === 'delivery') {
        // Staff use /manager/customers endpoint (this already works)
        const res = await api.get('/manager/customers');
        setUsers(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
      setError('Failed to load users. Please try again.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!formData.target_id) {
      setError('Please select a user');
      setLoading(false);
      return;
    }

    if (formData.description.trim().length < 10) {
      setError('Description must be at least 10 characters');
      setLoading(false);
      return;
    }

    try {
      const endpoint = feedbackType === 'complaint' 
        ? '/feedback/file_complaint' 
        : '/feedback/file_compliment';
      
      const res = await api.post(endpoint, formData);
      
      const successMessage = feedbackType === 'complaint'
        ? res.data.message + (res.data.weight === 2 ? '\n\n⭐ As a VIP member, your complaint carries 2x weight!' : '')
        : res.data.message + (res.data.weight === 2 ? '\n\n⭐ As a VIP member, your compliment has 2x impact!' : '');
      
      alert(successMessage);
      
      // Navigate based on role
      if (user.role === 'customer' || user.role === 'vip') {
        navigate('/customer/feedback');
      } else {
        navigate(`/${user.role}/feedback`);
      }
    } catch (err) {
      setError(err.response?.data?.error || `Failed to file ${feedbackType}`);
    } finally {
      setLoading(false);
    }
  };

  const getRoleName = () => {
    if (user.role === 'customer' || user.role === 'vip') return 'staff member';
    return 'customer';
  };

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Share Feedback</h1>
        <p className="text-gray-600 mt-2">
          Let us know about your experience with our {getRoleName()}s
        </p>
        {user.role === 'vip' && (
          <div className="mt-3 bg-yellow-50 border border-yellow-200 text-yellow-800 p-3 rounded-lg text-sm">
            ⭐ <strong>VIP Benefit:</strong> Your feedback carries 2x weight
          </div>
        )}
      </div>

      {/* Feedback Type Toggle */}
      <div className="mb-6 flex gap-2">
        <button
          onClick={() => setFeedbackType('complaint')}
          className={`flex-1 py-3 px-6 rounded-lg font-bold transition ${
            feedbackType === 'complaint'
              ? 'bg-red-600 text-white shadow-lg'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          📋 File Complaint
        </button>
        <button
          onClick={() => setFeedbackType('compliment')}
          className={`flex-1 py-3 px-6 rounded-lg font-bold transition ${
            feedbackType === 'compliment'
              ? 'bg-green-600 text-white shadow-lg'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          ⭐ Give Compliment
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 space-y-6">
        {/* Select User */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-2">
            {feedbackType === 'complaint' ? 'Who is your complaint about?' : 'Who would you like to compliment?'} *
          </label>
          {/* Defensive select dropdown */}
          <select
            required
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            value={formData.target_id}
            onChange={(e) => setFormData({...formData, target_id: e.target.value})}
          >
            <option value="">-- Select {user.role === 'customer' || user.role === 'vip' ? 'Employee' : 'Customer'} --</option>
            
            {user.role === 'customer' || user.role === 'vip' ? (
              <>
                <optgroup label="Chefs">
                  {users.filter(u => u.role === 'chef' || u.role === 'demoted_chef').map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.username} {emp.rating ? `(Rating: ${emp.rating.toFixed(1)}⭐)` : ''}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Delivery Personnel">
                  {users.filter(u => u.role === 'delivery' || u.role === 'demoted_delivery').map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.username} {emp.rating ? `(Rating: ${emp.rating.toFixed(1)}⭐)` : ''}
                    </option>
                  ))}
                </optgroup>
              </>
            ) : (
              <optgroup label="Customers">
                {users.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.username} {customer.role === 'vip' ? '⭐ VIP' : ''}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-bold text-gray-700 mb-2">
            {feedbackType === 'complaint' ? 'Describe the issue' : 'What did they do well?'} *
          </label>
          <textarea
            required
            rows="6"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            placeholder={
              feedbackType === 'complaint'
                ? "Please provide details about what happened... (minimum 10 characters)"
                : "Share what you appreciated... (minimum 10 characters)"
            }
            value={formData.description}
            onChange={(e) => setFormData({...formData, description: e.target.value})}
          />
          <p className="text-sm text-gray-500 mt-1">
            {formData.description.length} characters
          </p>
        </div>

        {/* Submit Buttons */}
        <div className="flex gap-3 justify-end pt-4 border-t">
          <button
            type="button"
            onClick={() => {
              if (user.role === 'customer' || user.role === 'vip') {
                navigate('/customer');
              } else {
                navigate(`/${user.role}`);
              }
            }}
            className="px-6 py-3 border border-gray-300 rounded-lg font-semibold text-gray-700 hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`px-6 py-3 rounded-lg font-bold transition disabled:opacity-50 ${
              feedbackType === 'complaint'
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
          >
            {loading ? 'Submitting...' : feedbackType === 'complaint' ? 'File Complaint' : 'Send Compliment'}
          </button>
        </div>
      </form>

      {/* Information Box */}
      <div className={`mt-6 border p-4 rounded-lg text-sm ${
        feedbackType === 'complaint'
          ? 'bg-blue-50 border-blue-200 text-blue-800'
          : 'bg-green-50 border-green-200 text-green-800'
      }`}>
        <p className="font-bold mb-2">
          {feedbackType === 'complaint' ? '📋 What happens next?' : '⭐ What happens next?'}
        </p>
        <ul className="list-disc list-inside space-y-1">
          {feedbackType === 'complaint' ? (
            <>
              <li>A manager will review your complaint</li>
              <li>The employee may dispute the complaint</li>
              <li>Manager will make a final decision (Uphold or Dismiss)</li>
              <li>If upheld, the employee receives a warning</li>
              <li>You'll be notified of the outcome</li>
            </>
          ) : (
            <>
              <li>A manager will review your compliment</li>
              <li>If approved, the person's rating increases</li>
              <li>VIP compliments have 2x impact on ratings</li>
              <li>Helps recognize excellent service</li>
              <li>Both parties are notified</li>
            </>
          )}
        </ul>
      </div>
    </div>
  );
};

export default FileFeedback;