import React, { useState, useEffect } from 'react';
import api from '../../api';

const ManagerDashboard = () => {
  const [activeTab, setActiveTab] = useState('complaints');
  const [complaints, setComplaints] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [pendingBids, setPendingBids] = useState([]);
  const [memo, setMemo] = useState('');
  const [flaggedAI, setFlaggedAI] = useState([]);
  
  // Fetch Data on Load
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const compRes = await api.get('/manager/complaints');
    setComplaints(compRes.data);
    const empRes = await api.get('/manager/employees');
    setEmployees(empRes.data);
    const bidRes = await api.get('/manager/pending_assignments');
    setPendingBids(bidRes.data);
    
    // Fetch Flagged AI
    try {
      const flagRes = await api.get('/manager/flagged_ai');
      setFlaggedAI(flagRes.data);
    } catch (err) {
      console.error("Failed to fetch flags");
    }
  };

  // --- ACTIONS ---
  const resolveComplaint = async (id, decision) => {
    await api.post('/manager/resolve_complaint', { complaint_id: id, decision });
    fetchData();
  };

  const handleHR = async (id, action) => {
    const res = await api.post('/manager/hr_action', { employee_id: id, action });
    alert(res.data.message);
    fetchData();
  };

  const assignDriver = async (orderId, bidId) => {
    try {
      await api.post('/manager/assign_driver', { order_id: orderId, bid_id: bidId, memo });
      alert('Driver Assigned');
      setMemo('');
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || 'Assignment Failed');
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Manager Control Center</h1>

      {/* Tabs */}
      <div className="flex gap-4 mb-8">
        {['complaints', 'hr', 'deliveries', 'ai_flags'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-2 rounded-full font-bold uppercase text-sm tracking-wide transition ${activeTab === tab ? 'bg-primary-red text-white shadow-lg' : 'bg-white text-gray-600 hover:bg-gray-100'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="bg-glass-white backdrop-blur-md p-6 rounded-2xl shadow-xl border border-white/40">
        
        {/* 1. COMPLAINTS TAB */}
        {activeTab === 'complaints' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold mb-4">Reputation Disputes</h2>
            {complaints.length === 0 && <p className="text-gray-500 italic">No open complaints.</p>}
            {complaints.map(c => (
              <div key={c.id} className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-primary-red">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="bg-red-100 text-red-800 text-xs font-bold px-2 py-1 rounded uppercase">
                      {c.weight === 2 ? 'VIP Complaint (2x Weight)' : 'Standard'}
                    </span>
                    <h3 className="font-bold text-lg mt-2">{c.filer} vs. {c.target}</h3>
                    <p className="text-gray-700 mt-1">"{c.description}"</p>
                    {c.is_disputed && (
                      <div className="mt-3 bg-yellow-50 p-3 rounded border border-yellow-200 text-sm">
                        <strong>🛡️ Employee Dispute:</strong> "{c.dispute_text}"
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <button onClick={() => resolveComplaint(c.id, 'UPHOLD')} className="bg-primary-red text-white px-4 py-2 rounded hover:bg-red-700 font-bold">Uphold</button>
                    <button onClick={() => resolveComplaint(c.id, 'DISMISS')} className="bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300 font-bold">Dismiss</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 2. HR TAB */}
        {activeTab === 'hr' && (
          <div>
            <h2 className="text-xl font-bold mb-4">Staff Performance</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
                  <tr>
                    <th className="p-4">Employee</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Rating</th>
                    <th className="p-4">Salary</th>
                    <th className="p-4">Demotions</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {employees.map(e => (
                    <tr key={e.id} className="hover:bg-gray-50">
                      <td className="p-4 font-bold">{e.username}</td>
                      <td className="p-4"><span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs uppercase">{e.role}</span></td>
                      <td className={`p-4 font-bold ${e.rating < 2 ? 'text-red-600' : 'text-green-600'}`}>{e.rating.toFixed(1)} ★</td>
                      <td className="p-4">${e.salary.toFixed(2)}</td>
                      <td className="p-4">{e.demotions}/2</td>
                      <td className="p-4 flex gap-2">
                        <button onClick={() => handleHR(e.id, 'DEMOTE')} className="text-red-600 border border-red-600 px-3 py-1 rounded hover:bg-red-50 text-sm font-bold">Demote</button>
                        <button onClick={() => handleHR(e.id, 'PROMOTE')} className="text-green-600 border border-green-600 px-3 py-1 rounded hover:bg-green-50 text-sm font-bold">Promote</button>
                        <button onClick={() => handleHR(e.id, 'FIRE')} className="text-gray-600 hover:text-red-600 px-3 py-1 text-sm font-bold">Fire</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. DELIVERIES TAB */}
        {activeTab === 'deliveries' && (
          <div>
            <h2 className="text-xl font-bold mb-4">Pending Assignments</h2>
            {pendingBids.length === 0 && <p className="text-gray-500 italic">No orders waiting for approval.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {pendingBids.map(order => (
                <div key={order.order_id} className="bg-white p-6 rounded-xl shadow-sm border">
                  <h3 className="font-bold text-gray-800 mb-2">Order #{order.order_id} (Customer: {order.customer})</h3>
                  <div className="space-y-3">
                    {order.bids.map(bid => (
                      <div key={bid.id} className="flex justify-between items-center bg-gray-50 p-3 rounded">
                        <div>
                          <span className="font-bold">Driver #{bid.driver}</span>
                          <span className="ml-2 text-green-600 font-bold">${bid.amount}</span>
                        </div>
                        <button 
                          onClick={() => assignDriver(order.order_id, bid.id)}
                          className="bg-blue-600 text-white px-3 py-1 rounded text-xs font-bold hover:bg-blue-700"
                        >
                          Approve
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4">
                    <input 
                      className="w-full border p-2 rounded text-sm" 
                      placeholder="Memo (Required if not lowest bid)..."
                      value={memo}
                      onChange={e => setMemo(e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. AI FLAGS TAB */}
        {activeTab === 'ai_flags' && (
          <div>
            <h2 className="text-xl font-bold mb-4">🚩 Flagged AI Responses</h2>
            {flaggedAI.length === 0 ? (
              <p className="text-gray-500 italic">No AI responses have been flagged as outrageous.</p>
            ) : (
              <div className="space-y-4">
                {flaggedAI.map(flag => (
                  <div key={flag.id} className="bg-red-50 p-6 rounded-xl shadow border border-red-200">
                    <div className="flex justify-between text-sm text-gray-500 mb-2">
                      <span className="font-bold text-red-700">Flag ID: #{flag.id}</span>
                      <span>{new Date(flag.created_at).toLocaleString()}</span>
                    </div>
                    <div className="mb-3">
                      <p className="font-bold text-gray-700 uppercase text-xs">User Question:</p>
                      <p className="text-gray-800 bg-white p-2 rounded border border-gray-200">{flag.question}</p>
                    </div>
                    {/* ✅ NEW: Show the Customer Reason */}
                    <div className="mb-3 bg-orange-50 p-2 rounded border border-orange-100">
                      <p className="font-bold text-orange-800 uppercase text-xs">⚠️ Customer Report:</p>
                      <p className="text-orange-900 italic">"{flag.reason}"</p>
                    </div>
                    <div>
                      <p className="font-bold text-red-700 uppercase text-xs">Outrageous Answer:</p>
                      <p className="text-gray-800 bg-white p-2 rounded border border-red-200">{flag.answer}</p>
                    </div>
                    <div className="mt-4 text-right">
                       {/* You could add a delete button here later, but for demo viewing is enough */}
                       <span className="text-xs text-red-500 font-bold italic">Reviewing...</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default ManagerDashboard;