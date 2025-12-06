import React, { useState, useEffect } from 'react';
import api from '../../api';

const Forum = () => {
  const [threads, setThreads] = useState([]);
  const [newThread, setNewThread] = useState({ title: '', body: '' });
  const [showModal, setShowModal] = useState(false);

  const fetchThreads = async () => {
    const res = await api.get('/forum/threads');
    setThreads(res.data);
  };

  useEffect(() => {
    fetchThreads();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post('/forum/create_thread', newThread);
    setShowModal(false);
    setNewThread({ title: '', body: '' });
    fetchThreads();
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800">Community Forum</h1>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-primary-red text-white px-6 py-2 rounded-full font-bold hover:bg-red-700 transition shadow-md"
        >
          + New Discussion
        </button>
      </div>

      <div className="space-y-4">
        {threads.map(thread => (
          <div key={thread.id} className={`bg-white p-6 rounded-xl shadow border hover:shadow-md transition ${thread.is_locked ? 'border-red-200 bg-red-50' : 'border-gray-100'}`}>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                  {thread.title}
                  {thread.is_locked && <span className="bg-red-600 text-white text-xs px-2 py-0.5 rounded">LOCKED</span>}
                </h3>
                <p className="text-gray-500 text-sm mt-1">Posted by <span className="font-semibold text-gray-700">{thread.author}</span></p>
              </div>
            </div>
            <p className="mt-4 text-gray-700">{thread.body}</p>
          </div>
        ))}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-2xl w-full max-w-lg shadow-2xl">
            <h2 className="text-2xl font-bold mb-4">Start a Discussion</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input 
                placeholder="Topic Title" 
                className="w-full border p-3 rounded-lg focus:ring-2 focus:ring-primary-red outline-none"
                value={newThread.title}
                onChange={e => setNewThread({...newThread, title: e.target.value})}
              />
              <textarea 
                placeholder="What's on your mind?" 
                rows="4"
                className="w-full border p-3 rounded-lg focus:ring-2 focus:ring-primary-red outline-none"
                value={newThread.body}
                onChange={e => setNewThread({...newThread, body: e.target.value})}
              />
              <div className="flex gap-3 justify-end mt-4">
                <button type="button" onClick={() => setShowModal(false)} className="text-gray-600 hover:text-gray-800 font-semibold">Cancel</button>
                <button className="bg-primary-red text-white px-6 py-2 rounded-lg font-bold hover:bg-red-700">Post</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Forum;