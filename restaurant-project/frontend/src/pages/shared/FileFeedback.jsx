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
  
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line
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
                total: o.pay, 
                date: 'Recent', 
                description: `Customer: ${o.customer} (${o.address})`,
                customer_id: o.customer_id, // Ensure backend returns this
                items: o.items || [] 
            }));
        } 
        else if (user.role === 'chef' || user.role === 'demoted_chef') {
            // Chefs see PAST delivered orders
            res = await api.get('/staff/history');
            data = res.data.map(o => ({
                id: o.id,
                total: 0, 
                date: o.date,
                description: `Customer: ${o.customer}`,
                customer_id: o.customer ? o.customer_id : null, // ✅ Handle null
                items: o.items || []
            }));
        }
        setOrders(data);
    } catch (err) { console.error(err); }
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
        
        // Logic for Staff Complaining/Complimenting Customer
        if (['chef', 'delivery', 'demoted_chef', 'demoted_delivery'].includes(user.role)) {
             if(order.customer_id) {
                 options.push({ id: order.customer_id, label: `Customer` });
             } else {
                 options.push({ id: null, label: "Unknown Customer (Deleted)" });
             }
        }
        
        // Logic for Customer Complaining/Complimenting Staff
        else {
             // Add Driver
            if (order.delivery_person_id) {
                options.push({ id: order.delivery_person_id, role: 'delivery', label: `Driver for Order #${order.id}` });
            }
            // Add Chefs
            if (order.items && Array.isArray(order.items)) {
                const uniqueChefIds = [...new Set(order.items.map(item => item.chef_id).filter(id => id))];
                uniqueChefIds.forEach(chefId => {
                    const itemNames = order.items.filter(item => item.chef_id === chefId).map(item => item.name);
                    options.push({ id: chefId, role: 'chef', label: `Chef (Made: ${itemNames.join(', ')})` });
                });
            }
        }
        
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
        // Redirect to Dashboard as requested
        if (user.role === 'customer' || user.role === 'vip') {
            navigate('/customer');
        } else if (['chef', 'demoted_chef'].includes(user.role)) {
            navigate('/chef');
        } else if (['delivery', 'demoted_delivery'].includes(user.role)) {
            navigate('/delivery');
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
                    <label className="block font-bold text-sm text-gray-700 mb-1">
                        {['chef','delivery','demoted_chef','demoted_delivery'].includes(user.role) ? "Select Customer" : "Select Staff Member"}
                    </label>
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