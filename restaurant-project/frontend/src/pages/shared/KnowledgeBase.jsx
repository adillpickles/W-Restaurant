import React, { useState, useEffect } from 'react';
import api from '../../api';

const KnowledgeBase = () => {
  const [entries, setEntries] = useState([]);
  const [newEntry, setNewEntry] = useState({ keywords: '', answer: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchKB();
  }, []);

  const fetchKB = async () => {
    try {
      const res = await api.get('/staff/kb');
      setEntries(res.data);
    } catch (err) {
      console.error('Failed to fetch KB');
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newEntry.keywords || !newEntry.answer) return;

    setLoading(true);
    try {
      await api.post('/staff/kb', newEntry);
      setNewEntry({ keywords: '', answer: '' });
      fetchKB();
      alert('Entry added to AI Knowledge Base');
    } catch (err) {
      alert(`Failed to add entry. ${err.response.data.error}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this knowledge entry?')) return;
    try {
      await api.delete(`/staff/kb/${id}`);
      fetchKB();
    } catch (err) {
      alert(`Failed to delete entry. ${err.response.data.error}`);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800">🧠 AI Knowledge Base</h1>
        <p className="text-gray-600">Teach the AI how to answer customer questions. Add keywords and the correct response.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Add Form */}
        <div className="bg-white p-6 rounded-xl shadow-lg h-fit border border-purple-100">
          <h2 className="text-xl font-bold mb-4 text-purple-800">Add New Knowledge</h2>
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Keywords (comma separated)</label>
              <input 
                className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                placeholder="e.g. vegan, vegetarian, plant-based"
                value={newEntry.keywords}
                onChange={e => setNewEntry({...newEntry, keywords: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">The AI's Answer</label>
              <textarea 
                className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                rows="4"
                placeholder="e.g. Yes! We have the Spicy Truffle Pasta..."
                value={newEntry.answer}
                onChange={e => setNewEntry({...newEntry, answer: e.target.value})}
                required
              />
            </div>
            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-purple-600 text-white py-3 rounded-lg font-bold hover:bg-purple-700 transition shadow-md disabled:opacity-50"
            >
              {loading ? 'Teaching AI...' : '➕ Add to Knowledge Base'}
            </button>
          </form>
        </div>

        {/* List Entries */}
        <div className="md:col-span-2 space-y-4">
          <h2 className="text-xl font-bold text-gray-800">Current Knowledge ({entries.length})</h2>
          {entries.length === 0 ? (
            <div className="bg-white p-8 rounded-xl shadow text-center text-gray-500 italic">
              The AI knows nothing yet. Add some entries!
            </div>
          ) : (
            entries.map(item => (
              <div key={item.id} className="bg-white p-6 rounded-xl shadow border border-gray-200 hover:shadow-md transition relative group">
                {/* Only Manager can delete, prevent Driver crash */}
                {JSON.parse(localStorage.getItem('user'))?.role === 'manager' && (
                <button 
                  onClick={() => handleDelete(item.id)}
                  className="absolute top-4 right-4 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition"
                  title="Delete Entry"
                >
                  🗑️
                </button>
                )}
                <div className="mb-2">
                  <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-1 rounded uppercase tracking-wide">
                    Keywords
                  </span>
                  <p className="text-gray-700 font-mono text-sm mt-1">{item.keywords}</p>
                </div>
                <div>
                  <span className="bg-green-100 text-green-800 text-xs font-bold px-2 py-1 rounded uppercase tracking-wide">
                    Answer
                  </span>
                  <p className="text-gray-800 mt-1">{item.answer}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default KnowledgeBase;