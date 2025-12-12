import React, { useState, useEffect } from 'react';
import api from '../../api';
import Modal from '../../components/Modal'; // ✅ Import Modal

const ManagerHome = () => {
  const [employees, setEmployees] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [compliments, setCompliments] = useState([]);
  const [pendingBids, setPendingBids] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [flaggedAI, setFlaggedAI] = useState([]);
  const [deletionRequests, setDeletionRequests] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState({ revenue: 0, orders: 0 });
  const [newEmployee, setNewEmployee] = useState({ username: '', email: '', password: '', role: 'chef', salary: '' });
  
  // ✅ Modal States
  const [modalType, setModalType] = useState(null); // 'FIRE', 'MEMO'
  const [modalData, setModalData] = useState({});
  const [modalInput, setModalInput] = useState('');
  
  useEffect(() => {
    fetchData();
    // eslint-disable-next-line
  }, []);

  const handleHire = async (e) => {
    e.preventDefault();
    if (!newEmployee.username || !newEmployee.email || !newEmployee.password || !newEmployee.salary) {
      alert("All fields are required");
      return;
    }

    try {
      await api.post('/manager/hire', newEmployee);
      alert(`Hired ${newEmployee.username} as ${newEmployee.role}`);
      setNewEmployee({ username: '', email: '', password: '', role: 'chef', salary: '' });
      fetchData();
    } catch (err) {
      alert('Hiring failed: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  const fetchData = async () => {
    try {
      const empRes = await api.get('/manager/employees');
      const compRes = await api.get('/manager/complaints');
      const compliRes = await api.get('/manager/compliments');
      const bidsRes = await api.get('/manager/pending_assignments');
      const pendingRes = await api.get('/manager/pending_users');
      const aiRes = await api.get('/manager/flagged_ai');
      const statsRes = await api.get('/manager/stats');

      setEmployees(empRes.data);
      setComplaints(compRes.data);
      setCompliments(compliRes.data);
      setPendingBids(bidsRes.data);
      setPendingUsers(pendingRes.data);
      setFlaggedAI(aiRes.data);
      setStats(statsRes.data);
      
      const delRes = await api.get('/manager/deletion_requests');
      setDeletionRequests(delRes.data);
    } catch (err) {
      console.error('Failed to fetch data:', err);
    }
  };

  const handleResolveComplaint = async (complaintId, action) => {
    const actionText = "MARK_FALSE" ? "reject and mark false" : action.toLowerCase();
    if (!window.confirm(`Are you sure you want to ${actionText} this complaint?`)) {
      return;
    }

    try {
      const res = await api.post('/manager/moderate', { 
        complaint_id: complaintId, 
        action
      });
      alert(res.data.message);
      fetchData();
    } catch (err) {
      alert('Failed to resolve complaint: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  const handleResolveCompliment = async (complimentId, action) => {
    const actionText = action === 'APPROVE' ? 'approve' : 'reject';
    if (!window.confirm(`Are you sure you want to ${actionText} this compliment?`)) {
      return;
    }

    try {
      const res = await api.post(`/manager/compliments/${complimentId}/resolve`, { action });
      alert(res.data.message);
      fetchData();
    } catch (err) {
      alert('Failed to resolve compliment: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  const handleAssignDriver = async (orderId, bidId, lowestAmount, bidAmount) => {
    if (bidAmount > lowestAmount) {
      // Open Modal for Memo
      setModalData({ orderId, bidId });
      setModalType('MEMO');
      setModalInput('');
    } else {
      // Direct Assign
      try {
        await api.post('/manager/assign_driver', { order_id: orderId, bid_id: bidId });
        alert('Driver assigned successfully!');
        fetchData();
      } catch (err) {
        alert(err.response?.data?.error);
      }
    }
  };

  const submitAssignWithMemo = async () => {
    if (modalInput.trim().length < 10) return alert('Memo must be 10+ chars');
    try {
        await api.post('/manager/assign_driver', { 
            order_id: modalData.orderId, 
            bid_id: modalData.bidId, 
            memo: modalInput 
        });
        alert('Driver assigned!');
        setModalType(null);
        fetchData();
    } catch(err) { alert(err.response?.data?.error); }
  };

  const handleApproveUser = async (userId, action) => {
    try {
      await api.post('/manager/approve_user', { user_id: userId, action });
      alert(action === 'APPROVE' ? 'User Approved' : 'User Rejected');
      fetchData();
    } catch (err) {
      alert('Action failed');
    }
  };

  const handleFireEmployee = (employeeId, employeeName) => {
    setModalData({ id: employeeId, name: employeeName });
    setModalType('FIRE');
    setModalInput('');
  };

  const submitFire = async () => {
    if (modalInput.trim().length < 10) return alert('Reason must be 10+ chars');
    if (!window.confirm("Confirm Firing? This cannot be undone.")) return;
    
    try {
      const res = await api.post(`/manager/fire/${modalData.id}`, { reason: modalInput });
      alert(res.data.message);
      setModalType(null);
      fetchData();
    } catch (err) { alert(err.response?.data?.error); }
  };

  const formatDate = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold mb-8 text-gray-800">Manager Dashboard</h1>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'overview'
              ? 'bg-primary-red text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          📊 Overview
        </button>
        <button
          onClick={() => setActiveTab('employees')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'employees'
              ? 'bg-primary-red text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          👥 Employees
        </button>
        <button
          onClick={() => setActiveTab('complaints')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'complaints'
              ? 'bg-primary-red text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          📋 Complaints ({complaints.filter(c => c.status === 'OPEN').length})
        </button>
        <button
          onClick={() => setActiveTab('compliments')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'compliments'
              ? 'bg-primary-red text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          ⭐ Compliments ({compliments.filter(c => c.status === 'PENDING').length})
        </button>
        <button
          onClick={() => setActiveTab('deliveries')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'deliveries'
              ? 'bg-primary-red text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          🚚 Deliveries ({pendingBids.length})
        </button>
        <button
          onClick={() => setActiveTab('approvals')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'approvals'
              ? 'bg-primary-red text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          ✅ Approvals ({pendingUsers.length})
        </button>
        <button
          onClick={() => setActiveTab('ai_flags')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'ai_flags'
              ? 'bg-primary-red text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          🚩 AI Flags ({flaggedAI.length})
        </button>
        <button
          onClick={() => setActiveTab('deletion_requests')}
          className={`px-6 py-3 rounded-lg font-bold whitespace-nowrap transition ${
            activeTab === 'deletion_requests' ? 'bg-primary-red text-white shadow-lg' : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          🗑️ Deletion Requests
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Manager Overview</h2>
          
          {/* Earnings Card */}
          <div className="bg-gradient-to-r from-green-700 to-green-600 text-white p-6 rounded-xl shadow-lg mb-6">
            <h3 className="text-lg font-bold opacity-90">Total Restaurant Revenue</h3>
            <p className="text-4xl font-bold mt-2">${stats.revenue.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
            <p className="text-sm opacity-75 mt-1">Across {stats.orders} Total Orders</p>
          </div>

          <div className="grid grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-lg font-semibold text-gray-600">Total Employees</h3>
              <p className="text-4xl font-bold text-primary-red mt-2">{employees.length}</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-lg font-semibold text-gray-600">Open Complaints</h3>
              <p className="text-4xl font-bold text-orange-600 mt-2">
                {complaints.filter(c => c.status === 'OPEN').length}
              </p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="text-lg font-semibold text-gray-600">Pending Compliments</h3>
              <p className="text-4xl font-bold text-green-600 mt-2">
                {compliments.filter(c => c.status === 'PENDING').length}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Employees Tab */}
      {activeTab === 'employees' && (
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Employee Management</h2>

          {/* Hire Form */}
          <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 mb-8">
            <h3 className="font-bold text-lg mb-4 text-gray-700">➕ Hire New Staff</h3>
            <form onSubmit={handleHire} className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <input 
                placeholder="Username" 
                className="p-2 border rounded"
                value={newEmployee.username}
                onChange={e => setNewEmployee({...newEmployee, username: e.target.value})}
              />
              <input 
                placeholder="Email" 
                type="email"
                className="p-2 border rounded"
                value={newEmployee.email}
                onChange={e => setNewEmployee({...newEmployee, email: e.target.value})}
              />
              <input 
                placeholder="Password" 
                className="p-2 border rounded"
                value={newEmployee.password}
                onChange={e => setNewEmployee({...newEmployee, password: e.target.value})}
              />
              <input 
                placeholder="Salary ($)" 
                type="number"
                className="p-2 border rounded"
                value={newEmployee.salary}
                onChange={e => setNewEmployee({...newEmployee, salary: e.target.value})}
              />
              <select 
                className="p-2 border rounded"
                value={newEmployee.role}
                onChange={e => setNewEmployee({...newEmployee, role: e.target.value})}
              >
                <option value="chef">Chef</option>
                <option value="delivery">Delivery</option>
              </select>
              <button type="submit" className="bg-green-600 text-white font-bold py-2 rounded md:col-span-5 hover:bg-green-700">
                Hire Employee
              </button>
            </form>
          </div>
          
          {employees.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">No employees found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {employees.map(emp => (
                <div key={emp.id} className="bg-white p-6 rounded-xl shadow border border-gray-200">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800">
                        {emp.username}
                        <span className={`ml-3 text-sm px-3 py-1 rounded-full ${
                          emp.role === 'chef' ? 'bg-purple-100 text-purple-800' :
                          emp.role === 'delivery' ? 'bg-blue-100 text-blue-800' :
                          emp.role === 'demoted_chef' ? 'bg-red-100 text-red-800' :
                          'bg-orange-100 text-orange-800'
                        }`}>
                          {emp.role === 'demoted_chef' ? '⚠️ Demoted Chef' :
                           emp.role === 'demoted_delivery' ? '⚠️ Demoted Delivery' :
                           emp.role === 'chef' ? '👨‍🍳 Chef' : '🚗 Delivery'}
                        </span>
                      </h3>
                      <p className="text-gray-600 text-sm mt-1">{emp.email}</p>
                      <div className="flex gap-4 mt-2 text-sm">
                        {/* Show Salary */}
                        <span className="text-gray-600 flex items-center gap-2">
                          💰 Salary: <strong className="text-green-600">${emp.salary?.toLocaleString() || '0'}</strong>
                          <button 
                            onClick={async () => {
                              const newSal = prompt("Enter new annual salary:", emp.salary);
                              if (newSal && !isNaN(newSal)) {
                                try {
                                  await api.post('/manager/update_salary', { employee_id: emp.id, new_salary: newSal });
                                  fetchData();
                                } catch (e) { alert("Failed to update salary"); }
                              }
                            }}
                            className="text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 px-2 py-0.5 rounded border border-gray-300"
                          >
                            ✏️ Edit
                          </button>
                        </span>
                        <span className="text-gray-600">Rating: <strong>{emp.rating}⭐</strong></span>
                        <span className="text-gray-600">Warnings: <strong className="text-red-600">{emp.warnings}</strong></span>
                        <span className="text-green-600">Compliments: <strong>{emp.compliments_count}</strong></span>
                      </div>
                    </div>
                    
                    {/* Action Buttons */}
                    <div className="flex flex-col gap-2 ml-4">
                       {/* Bonus Button */}
                       <button 
                        onClick={async () => {
                          try {
                            const res = await api.post(`/manager/give_bonus/${emp.id}`);
                            alert(res.data.message);
                            fetchData();
                          } catch (err) { alert(err.response?.data?.error); }
                        }}
                        className="bg-yellow-400 text-yellow-900 px-3 py-1 rounded font-bold text-sm hover:bg-yellow-500 transition shadow-sm w-full"
                      >
                        💰 Bonus ($100)
                      </button>

                      {/* Fire Button */}
                      <button
                        onClick={() => handleFireEmployee(emp.id, emp.username)}
                        className="bg-red-600 text-white px-3 py-1 rounded font-bold text-sm hover:bg-red-700 transition shadow-sm w-full"
                        title="Fire this employee"
                      >
                        🔥 Fire
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Complaints Tab */}
      {activeTab === 'complaints' && (
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Complaint Management</h2>
          
          {complaints.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">No complaints to review</p>
            </div>
          ) : (
            <div className="space-y-4">
              {complaints.map(complaint => (
                <div key={complaint.id} className={`bg-white p-6 rounded-xl shadow border-2 ${
                  complaint.status === 'OPEN' ? 'border-orange-200' : 
                  complaint.status === 'UPHELD' ? 'border-red-200' : 'border-gray-200'
                }`}>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        Complaint #{complaint.id}
                        <span className={`text-sm px-3 py-1 rounded-full font-bold ${
                          complaint.status === 'OPEN' ? 'bg-orange-100 text-orange-800' :
                          complaint.status === 'UPHELD' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {complaint.status}
                        </span>
                        {complaint.is_disputed && (
                          <span className="text-sm px-2 py-1 rounded-full bg-yellow-100 text-yellow-800 font-bold">
                            🛡️ DISPUTED
                          </span>
                        )}
                        {complaint.weight === 2 && (
                          <span className="text-sm px-2 py-1 rounded-full bg-yellow-100 text-yellow-800 font-bold">
                            ⭐ VIP 2x Weight
                          </span>
                        )}
                      </h3>
                      <p className="text-gray-600 text-sm mt-1">
                        <strong>From:</strong> {complaint.filer} ({complaint.filer_role})
                        {' → '}
                        <strong>Against:</strong> {complaint.target} ({complaint.target_role})
                      </p>
                      <p className="text-gray-500 text-xs mt-1">{formatDate(complaint.created_at)}</p>
                    </div>

                    {complaint.status === 'OPEN' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleResolveComplaint(complaint.id, 'UPHOLD')}
                          className="bg-red-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-red-700 transition"
                        >
                          ✅ Uphold
                        </button>
                        <button
                          onClick={() => handleResolveComplaint(complaint.id, 'DISMISS')}
                          className="bg-gray-500 text-white px-3 py-2 rounded-lg font-bold hover:bg-gray-600 transition text-sm"
                        >
                          Dismiss
                        </button>
                        <button
                          onClick={() => handleResolveComplaint(complaint.id, 'MARK_FALSE')}
                          className="bg-red-800 text-white px-3 py-2 rounded-lg font-bold hover:bg-red-900 transition text-sm"
                          title="Mark as Meritless (Warns Filer)"
                        >
                          ⚠️ Mark False
                        </button>
                      </div>
                    )}
                    {complaint.status === 'OPEN' && (
                        <div className="mt-2 text-right">
                            <button
                                onClick={async () => {
                                    if(!window.confirm("Use an existing Compliment to cancel this Complaint?")) return;
                                    try {
                                        const res = await api.post('/manager/swap_compliment_complaint', { complaint_id: complaint.id });
                                        alert(res.data.message);
                                        fetchData();
                                    } catch (err) { alert(err.response?.data?.error); }
                                }}
                                className="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded border border-purple-200 hover:bg-purple-200 font-bold"
                            >
                                ♻️ Use Compliment to Cancel
                            </button>
                        </div>
                    )}
                  </div>

                  <div className="bg-red-50 p-4 rounded-lg border border-red-200 mb-3">
                    <p className="text-gray-700">{complaint.description}</p>
                  </div>

                  {complaint.is_disputed && complaint.dispute_text && (
                    <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200 mb-3">
                      <p className="text-yellow-800 font-bold mb-1">🛡️ Employee Dispute:</p>
                      <p className="text-yellow-700">{complaint.dispute_text}</p>
                    </div>
                  )}

                  {complaint.status === 'UPHELD' && (
                    <div className="bg-red-100 p-3 rounded text-sm text-red-800">
                      ✅ <strong>Complaint Upheld:</strong> Warning issued to {complaint.target} (weight: {complaint.weight})
                    </div>
                  )}

                  {complaint.status === 'DISMISSED' && (
                    <div className="bg-gray-100 p-3 rounded text-sm text-gray-700">
                      ❌ <strong>Complaint Dismissed:</strong> No action taken
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Compliments Tab */}
      {activeTab === 'compliments' && (
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Compliment Management</h2>
          
          {compliments.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">No compliments to review</p>
            </div>
          ) : (
            <div className="space-y-4">
              {compliments.map(comp => (
                <div key={comp.id} className={`bg-white p-6 rounded-xl shadow border-2 ${
                  comp.status === 'PENDING' ? 'border-yellow-200' : 
                  comp.status === 'APPROVED' ? 'border-green-200' : 'border-gray-200'
                }`}>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        Compliment #{comp.id}
                        <span className={`text-sm px-3 py-1 rounded-full font-bold ${
                          comp.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                          comp.status === 'APPROVED' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {comp.status}
                        </span>
                        {comp.weight === 2 && (
                          <span className="text-sm px-2 py-1 rounded-full bg-yellow-100 text-yellow-800 font-bold">
                            ⭐ VIP 2x Weight
                          </span>
                        )}
                      </h3>
                      <p className="text-gray-600 text-sm mt-1">
                        <strong>From:</strong> {comp.filer} ({comp.filer_role})
                        {' → '}
                        <strong>For:</strong> {comp.target} ({comp.target_role})
                      </p>
                      <p className="text-gray-500 text-xs mt-1">{formatDate(comp.created_at)}</p>
                    </div>

                    {comp.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleResolveCompliment(comp.id, 'APPROVE')}
                          className="bg-green-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-700 transition"
                        >
                          ✅ Approve
                        </button>
                        <button
                          onClick={() => handleResolveCompliment(comp.id, 'REJECT')}
                          className="bg-gray-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-gray-700 transition"
                        >
                          ❌ Reject
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <p className="text-gray-700">{comp.description}</p>
                  </div>

                  {comp.status === 'APPROVED' && (
                    <div className="mt-3 bg-green-100 p-3 rounded text-sm text-green-800">
                      ✅ <strong>Approved:</strong> {comp.target}'s rating was boosted by +{(0.1 * comp.weight).toFixed(1)}
                    </div>
                  )}

                  {comp.status === 'REJECTED' && (
                    <div className="mt-3 bg-gray-100 p-3 rounded text-sm text-gray-700">
                      ❌ <strong>Rejected:</strong> This compliment was not approved
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Deliveries Tab */}
      {activeTab === 'deliveries' && (
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Delivery Bid Approval</h2>
          
          {pendingBids.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">No pending delivery bids</p>
            </div>
          ) : (
            <div className="space-y-6">
              {pendingBids.map(order => {
                const lowestBid = Math.min(...order.bids.map(b => b.amount));
                
                return (
                  <div key={order.order_id} className="bg-white p-6 rounded-xl shadow border border-gray-200">
                    <div className="mb-4">
                      <h3 className="text-xl font-bold text-gray-800">
                        Order #{order.order_id}
                        <span className="ml-3 text-sm text-gray-600">Customer: {order.customer}</span>
                      </h3>
                    </div>

                    <div className="space-y-3">
                      {order.bids.map(bid => (
                        <div 
                          key={bid.id} 
                          className={`p-4 rounded-lg border-2 flex justify-between items-center ${
                            bid.amount === lowestBid 
                              ? 'bg-green-50 border-green-300' 
                              : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          <div>
                            <span className="font-bold text-gray-800">
                              Driver ID: {bid.driver}
                            </span>
                            <span className="ml-4 text-2xl font-bold text-green-700">
                              ${bid.amount.toFixed(2)}
                            </span>
                            {bid.amount === lowestBid && (
                              <span className="ml-3 bg-green-600 text-white text-xs px-2 py-1 rounded font-bold">
                                Lowest Bid
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() => handleAssignDriver(order.order_id, bid.id, lowestBid, bid.amount)}
                            className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition"
                          >
                            Approve
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 bg-yellow-50 border border-yellow-200 text-yellow-800 p-3 rounded text-sm">
                      ⚠️ <strong>Note:</strong> If you approve a bid that is not the lowest, you'll be asked for justification.
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Approvals Tab */}
      {activeTab === 'approvals' && (
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">New User Approvals</h2>
          {pendingUsers.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">No pending registrations</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingUsers.map(u => (
                <div key={u.id} className="bg-white p-6 rounded-xl shadow border border-gray-200 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-lg text-gray-800">{u.username}</h3>
                    <p className="text-gray-600">{u.email}</p>
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => handleApproveUser(u.id, 'APPROVE')}
                      className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700"
                    >
                      Approve
                    </button>
                    <button 
                      onClick={() => handleApproveUser(u.id, 'REJECT')}
                      className="bg-red-600 text-white px-4 py-2 rounded font-bold hover:bg-red-700"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AI Flags Tab */}
      {activeTab === 'ai_flags' && (
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">🚩 Flagged AI Responses</h2>
          {flaggedAI.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">No flagged responses.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {flaggedAI.map(flag => (
                <div key={flag.id} className="bg-white p-6 rounded-xl shadow border border-red-200">
                  <div className="flex justify-between text-sm text-gray-500 mb-2">
                    <span className="font-bold text-red-700">Flag ID: #{flag.id}</span>
                    <span>{new Date(flag.created_at).toLocaleString()}</span>
                  </div>
                  <div className="mb-3">
                    <p className="font-bold text-gray-700 uppercase text-xs">User Question:</p>
                    <p className="text-gray-800 bg-gray-50 p-2 rounded border border-gray-200">{flag.question}</p>
                  </div>
                  <div className="mb-3 bg-orange-50 p-2 rounded border border-orange-100">
                    <p className="font-bold text-orange-800 uppercase text-xs">⚠️ Customer Report:</p>
                    <p className="text-orange-900 italic">"{flag.reason}"</p>
                  </div>
                  <div>
                    <p className="font-bold text-red-700 uppercase text-xs">AI Answer:</p>
                    <p className="text-gray-800 bg-gray-50 p-2 rounded border border-red-200">{flag.answer}</p>
                  </div>
                  
                  {/* ✅ NEW: Ban Author Button */}
                  <div className="mt-4 flex justify-between items-center">
                        {flag.kb_author_id && (
                           <button 
                             onClick={async () => {
                                 if(!window.confirm("Ban this user from KB?")) return;
                                 await api.post(`/manager/ban_kb_author/${flag.kb_author_id}`);
                                 alert("User banned from KB");
                             }}
                             className="text-xs bg-red-600 text-white px-3 py-1 rounded font-bold hover:bg-red-700"
                           >
                             🔥 Ban Author (ID: {flag.kb_author_id})
                           </button>
                        )}
                        <span className="text-xs text-red-500 font-bold italic">Reviewing...</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Deletion Requests Tab */}
      {activeTab === 'deletion_requests' && (
        <div>
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Account Deletion & Bans</h2>
            {deletionRequests.length === 0 ? <p className="text-gray-500">No pending requests.</p> : (
                <div className="space-y-4">
                    {deletionRequests.map(req => (
                        <div key={req.id} className="bg-white p-6 rounded-xl shadow border border-red-200 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-lg text-red-800">{req.username}</h3>
                                <p className="text-gray-600">{req.reason}</p>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={async () => {
                                    await api.post(`/manager/handle_deletion/${req.id}`, {action: 'APPROVE'});
                                    fetchData();
                                }} className="bg-red-600 text-white px-4 py-2 rounded font-bold">Confirm Delete/Ban</button>
                                <button onClick={async () => {
                                    await api.post(`/manager/handle_deletion/${req.id}`, {action: 'REJECT'});
                                    fetchData();
                                }} className="bg-gray-500 text-white px-4 py-2 rounded font-bold">Dismiss/Reset</button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
      )}

      {/* Shared Input Modal */}
      <Modal isOpen={!!modalType} onClose={() => setModalType(null)} title={modalType === 'FIRE' ? '🔥 Fire Employee' : '📝 Justification Memo'}>
        <p className="mb-2 text-gray-600 text-sm">
            {modalType === 'FIRE' 
                ? `Please explain why you are firing ${modalData.name}.` 
                : 'You selected a higher bid. Please explain why.'}
        </p>
        <textarea
            className="w-full border p-2 rounded"
            rows="4"
            placeholder="Minimum 10 characters..."
            value={modalInput}
            onChange={e => setModalInput(e.target.value)}
        />
        <button 
            onClick={modalType === 'FIRE' ? submitFire : submitAssignWithMemo}
            className={`w-full mt-4 py-2 rounded text-white font-bold ${modalType === 'FIRE' ? 'bg-red-600' : 'bg-blue-600'}`}
        >
            {modalType === 'FIRE' ? 'Confirm Fire' : 'Confirm Assignment'}
        </button>
      </Modal>
    </div>
  );
};

export default ManagerHome;