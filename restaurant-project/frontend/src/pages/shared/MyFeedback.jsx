import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import Modal from '../../components/Modal'; // ✅ Import

const MyFeedback = () => {
  const [disputeModal, setDisputeModal] = useState({ isOpen: false, id: null });
  const [disputeText, setDisputeText] = useState('');
  const [complaints, setComplaints] = useState([]);
  const [compliments, setCompliments] = useState([]);
  const [complaintsAgainstMe, setComplaintsAgainstMe] = useState([]);
  const [complimentsForMe, setComplimentsForMe] = useState([]);
  const [activeTab, setActiveTab] = useState('filed'); // 'filed' or 'received'
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    fetchAllFeedback();
  }, []);

  const fetchAllFeedback = async () => {
    try {
      const [comp, compli, compAgainst, compliFor] = await Promise.all([
        api.get('/feedback/my_complaints'),
        api.get('/feedback/my_compliments'),
        api.get('/feedback/complaints_against_me'),
        api.get('/feedback/compliments_for_me')
      ]);
      
      setComplaints(comp.data);
      setCompliments(compli.data);
      setComplaintsAgainstMe(compAgainst.data);
      setComplimentsForMe(compliFor.data);
    } catch (err) {
      console.error('Failed to fetch feedback:', err);
    } finally {
      setLoading(false);
    }
  };

  const openDispute = (id) => {
    setDisputeModal({ isOpen: true, id });
    setDisputeText('');
  };

  const submitDispute = async () => {
    if (disputeText.trim().length < 10) return alert('Explanation must be 10+ chars');
    
    try {
      await api.post(`/feedback/dispute_complaint/${disputeModal.id}`, { dispute_text: disputeText });
      alert('Dispute submitted!');
      setDisputeModal({ isOpen: false, id: null });
      fetchAllFeedback();
    } catch (err) {
      alert(err.response?.data?.error);
    }
  };

  const formatDate = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric'
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      OPEN: 'bg-blue-100 text-blue-800',
      UPHELD: 'bg-red-100 text-red-800',
      DISMISSED: 'bg-gray-100 text-gray-800',
      PENDING: 'bg-yellow-100 text-yellow-800',
      APPROVED: 'bg-green-100 text-green-800',
      REJECTED: 'bg-gray-100 text-gray-800'
    };
    return styles[status] || 'bg-gray-100 text-gray-800';
  };

  const getBackLink = () => {
    if (user.role === 'customer' || user.role === 'vip') return '/customer';
    return `/${user.role}`;
  };

  if (loading) {
    return <div className="p-8 max-w-6xl mx-auto text-center"><p className="text-gray-500">Loading feedback...</p></div>;
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">My Feedback</h1>
          <p className="text-gray-600 mt-1">View complaints and compliments you've filed or received</p>
        </div>
        <Link
          to={`${getBackLink()}/file-feedback`}
          className="bg-blue-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-blue-700 transition shadow-md"
        >
          + New Feedback
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('filed')}
          className={`flex-1 py-3 px-6 rounded-lg font-bold transition ${
            activeTab === 'filed'
              ? 'bg-blue-600 text-white shadow-lg'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          📤 I Filed ({complaints.length + compliments.length})
        </button>
        <button
          onClick={() => setActiveTab('received')}
          className={`flex-1 py-3 px-6 rounded-lg font-bold transition ${
            activeTab === 'received'
              ? 'bg-blue-600 text-white shadow-lg'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          📥 About Me ({complaintsAgainstMe.length + complimentsForMe.length})
        </button>
      </div>

      {/* Content */}
      {activeTab === 'filed' ? (
        <div className="space-y-6">
          {/* Complaints Filed */}
          {complaints.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-gray-800 mb-3">Complaints Filed</h2>
              <div className="space-y-3">
                {complaints.map(complaint => (
                  <div key={complaint.id} className="bg-white p-5 rounded-lg shadow border border-gray-200">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold text-gray-800">
                          Against: {complaint.target} ({complaint.target_role})
                          <span className={`ml-2 text-xs px-2 py-1 rounded ${getStatusBadge(complaint.status)}`}>
                            {complaint.status}
                          </span>
                          {complaint.weight === 2 && <span className="ml-2 text-xs px-2 py-1 rounded bg-yellow-100 text-yellow-800">⭐ VIP 2x</span>}
                        </h3>
                        <p className="text-sm text-gray-500">{formatDate(complaint.created_at)}</p>
                      </div>
                    </div>
                    <p className="text-gray-700 text-sm bg-gray-50 p-3 rounded">{complaint.description}</p>
                    {complaint.is_disputed && (
                      <div className="mt-2 bg-yellow-50 border border-yellow-200 p-2 rounded text-sm">
                        <strong>Disputed:</strong> {complaint.dispute_text}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Compliments Filed */}
          {compliments.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-gray-800 mb-3">Compliments Given</h2>
              <div className="space-y-3">
                {compliments.map(comp => (
                  <div key={comp.id} className="bg-white p-5 rounded-lg shadow border border-green-200">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold text-gray-800">
                          For: {comp.target} ({comp.target_role})
                          <span className={`ml-2 text-xs px-2 py-1 rounded ${getStatusBadge(comp.status)}`}>
                            {comp.status}
                          </span>
                          {comp.weight === 2 && <span className="ml-2 text-xs px-2 py-1 rounded bg-yellow-100 text-yellow-800">⭐ VIP 2x</span>}
                        </h3>
                        <p className="text-sm text-gray-500">{formatDate(comp.created_at)}</p>
                      </div>
                    </div>
                    <p className="text-gray-700 text-sm bg-green-50 p-3 rounded">{comp.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {complaints.length === 0 && compliments.length === 0 && (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">You haven't filed any feedback yet.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Complaints Against Me */}
          {complaintsAgainstMe.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-gray-800 mb-3">Complaints Against Me</h2>
              <div className="space-y-3">
                {complaintsAgainstMe.map(complaint => (
                  <div key={complaint.id} className="bg-white p-5 rounded-lg shadow border border-red-200">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold text-gray-800">
                          From: {complaint.filer} ({complaint.filer_role})
                          <span className={`ml-2 text-xs px-2 py-1 rounded ${getStatusBadge(complaint.status)}`}>
                            {complaint.status}
                          </span>
                          {complaint.weight === 2 && <span className="ml-2 text-xs px-2 py-1 rounded bg-yellow-100 text-yellow-800">⭐ VIP 2x</span>}
                        </h3>
                        <p className="text-sm text-gray-500">{formatDate(complaint.created_at)}</p>
                      </div>
                      {complaint.status === 'OPEN' && !complaint.is_disputed && (
                        <button
                          onClick={() => openDispute(complaint.id)}
                          className="bg-orange-500 text-white px-4 py-2 rounded text-sm font-bold hover:bg-orange-600"
                        >
                          Dispute
                        </button>
                      )}
                    </div>
                    <p className="text-gray-700 text-sm bg-red-50 p-3 rounded">{complaint.description}</p>
                    {complaint.is_disputed && (
                      <div className="mt-2 bg-orange-50 border border-orange-200 p-2 rounded text-sm">
                        <strong>Your Dispute:</strong> {complaint.dispute_text}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Compliments For Me */}
          {complimentsForMe.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-gray-800 mb-3">Compliments I Received</h2>
              <div className="space-y-3">
                {complimentsForMe.map(comp => (
                  <div key={comp.id} className="bg-white p-5 rounded-lg shadow border border-green-200">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold text-gray-800">
                          From: {comp.filer} ({comp.filer_role})
                          <span className={`ml-2 text-xs px-2 py-1 rounded ${getStatusBadge(comp.status)}`}>
                            {comp.status}
                          </span>
                          {comp.weight === 2 && <span className="ml-2 text-xs px-2 py-1 rounded bg-yellow-100 text-yellow-800">⭐ VIP 2x</span>}
                        </h3>
                        <p className="text-sm text-gray-500">{formatDate(comp.created_at)}</p>
                      </div>
                    </div>
                    <p className="text-gray-700 text-sm bg-green-50 p-3 rounded">{comp.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {complaintsAgainstMe.length === 0 && complimentsForMe.length === 0 && (
            <div className="bg-white p-12 rounded-xl shadow text-center">
              <p className="text-gray-500 text-lg">No feedback about you yet.</p>
            </div>
          )}
        </div>
      )}
      
      <Modal isOpen={disputeModal.isOpen} onClose={() => setDisputeModal({isOpen:false, id:null})} title="🛡️ Dispute Complaint">
        <p className="text-sm text-gray-600 mb-2">Explain why this complaint is unfair:</p>
        <textarea
            className="w-full border p-2 rounded"
            rows="4"
            value={disputeText}
            onChange={e => setDisputeText(e.target.value)}
            placeholder="My side of the story..."
        />
        <button onClick={submitDispute} className="w-full bg-orange-500 text-white py-2 mt-4 rounded font-bold">
            Submit Dispute
        </button>
      </Modal>
    </div>
  );
};

export default MyFeedback;