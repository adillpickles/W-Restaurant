import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api';

const FileFeedback = () => {
  const [feedbackType, setFeedbackType] = useState('complaint');
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState('');
  const [targets, setTargets] = useState([]);
  const [formData, setFormData] = useState({ target_id: '', description: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
        let res;
        let data = [];

        if (user.role === 'customer' || user.role === 'vip') {
            res = await api.get('/orders/history');
            data = res.data.filter(o => o.status === 'DELIVERED');
        } 
        else if (user.role === 'delivery' || user.role === 'demoted_delivery') {
            // Drivers see their deliveries
            res = await api.get('/delivery/my_deliveries');
            // Normalize data to match customer history format for the dropdown
            data = res.data.map(o => ({ 
                id: o.id, 
                total: o.pay, // Use pay as total for driver view
                date: 'Recent', 
                description: `Customer: ${o.customer} (${o.address})` // Custom label
            }));
        } 
        else if (user.role === 'chef' || user.role === 'demoted_chef') {
            // Chefs see kitchen orders
            res = await api.get('/staff/kitchen_orders');
            data = res.data.map(o => ({
                id: o.order_id,
                total: 0, 
                date: o.created_at,
                description: `Customer: ${o.customer} (Items: ${o.items.join(', ')})`
            }));
        }

        setOrders(data);
    } catch (err) {
        console.error("Failed to load history");
    }
  };

  // When order changes, populate target options
  useEffect(() => {
    if (!selectedOrder) {
        setTargets([]);
        setFormData(prev => ({ ...prev, target_id: '' }));
        return;
    }
    
    const order = orders.find(o => o.id === parseInt(selectedOrder));
    if (order) {
        const options = [];
        
        // Add Driver
        if (order.delivery_person_id) {
            // Note: In a real app we'd fetch the name, but here we might need a separate call
            // or just generic "Driver for Order #X". Ideally the backend history endpoint returns name.
            // But checking order_routes.py, it returns ID.
            // For Demo smoothness, we can fetch /available_staff and filter by ID.
            options.push({ id: order.delivery_person_id, role: 'Driver', label: `Driver (ID: ${order.delivery_person_id})` });
        }

        // Add Chefs from Items
        order.items.forEach(item => {
            if (item.chef_id) {
                // Avoid duplicates
                if (!options.find(o => o.id === item.chef_id)) {
                    options.push({ id: item.chef_id, role: 'Chef', label: `Chef (Made: ${item.name})` });
                }
            }
        });
        
        setTargets(options);
    }
  }, [selectedOrder, orders]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
        const endpoint = feedbackType === 'complaint' ? '/feedback/file_complaint' : '/feedback/file_compliment';
        const res = await api.post(endpoint, formData);
        alert(res.data.message);
        if (user.role === 'customer' || user.role === 'vip') {
            navigate('/customer/feedback');
        } else {
            navigate(`/${user.role}/feedback`);
        }
    } catch (err) {
        alert(err.response?.data?.error);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl mx-auto bg-white rounded-xl shadow-lg mt-8 border border-gray-100">
        <h1 className="text-2xl font-bold mb-4 text-gray-800">Submit Feedback</h1>
        
        <div className="flex gap-2 mb-6">
            <button onClick={() => setFeedbackType('complaint')} className={`flex-1 py-2 rounded font-bold ${feedbackType === 'complaint' ? 'bg-red-600 text-white' : 'bg-gray-100'}`}>Complaint</button>
            <button onClick={() => setFeedbackType('compliment')} className={`flex-1 py-2 rounded font-bold ${feedbackType === 'compliment' ? 'bg-green-600 text-white' : 'bg-gray-100'}`}>Compliment</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Step 1: Select Order */}
            <div>
                <label className="block font-bold text-sm text-gray-700 mb-1">Select Delivered Order</label>
                <select 
                    className="w-full border p-3 rounded"
                    value={selectedOrder}
                    onChange={e => setSelectedOrder(e.target.value)}
                    required
                >
                    <option value="">-- Choose Order --</option>
                    {orders.map(o => (
                        <option key={o.id} value={o.id}>
                            Order #{o.id} - {o.description || `$${o.total?.toFixed(2)}`}
                        </option>
                    ))}
                </select>
            </div>

            {/* Step 2: Select Person */}
            {selectedOrder && (
                <div>
                    <label className="block font-bold text-sm text-gray-700 mb-1">Select Staff Member</label>
                    <select 
                        className="w-full border p-3 rounded"
                        value={formData.target_id}
                        onChange={e => setFormData({...formData, target_id: e.target.value})}
                        required
                    >
                        <option value="">-- Select Person --</option>
                        {targets.map(t => (
                            <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">You can only select staff involved in this specific order.</p>
                </div>
            )}

            <div>
                <label className="block font-bold text-sm text-gray-700 mb-1">Details</label>
                <textarea 
                    className="w-full border p-3 rounded"
                    rows="4"
                    placeholder="What happened? (Min 10 chars)"
                    value={formData.description}
                    onChange={e => setFormData({...formData, description: e.target.value})}
                    required
                />
            </div>

            <button disabled={loading} className={`w-full py-3 rounded text-white font-bold ${feedbackType==='complaint'?'bg-red-600':'bg-green-600'}`}>
                {loading ? 'Submitting...' : 'Submit Feedback'}
            </button>
        </form>
    </div>
  );
};

export default FileFeedback;