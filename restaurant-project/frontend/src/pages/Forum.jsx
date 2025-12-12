import React, { useState, useEffect } from 'react';
import api from '../api';

const Forum = () => {
  const [threads, setThreads] = useState([]);
  const [selectedThread, setSelectedThread] = useState(null);
  const [newThread, setNewThread] = useState({ title: '', body: '', category: 'General' });
  const [showModal, setShowModal] = useState(false);
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  const fetchThreads = async () => {
    try {
      const res = await api.get('/forum/threads');
      setThreads(res.data);
    } catch (err) {
      console.error('Failed to fetch threads:', err);
    }
  };

  const fetchThreadDetail = async (threadId) => {
    try {
      const res = await api.get(`/forum/threads/${threadId}`);
      setSelectedThread(res.data);
    } catch (err) {
      console.error('Failed to fetch thread details:', err);
      alert('Failed to load thread details');
    }
  };

  useEffect(() => {
    fetchThreads();
  }, []);

  const handleSubmitThread = async (e) => {
    e.preventDefault();
    try {
      // Prepend Category to Title to meet requirement without DB migration
      const payload = {
        title: `[${newThread.category.toUpperCase()}] ${newThread.title}`,
        body: newThread.body
      };
      await api.post('/forum/create_thread', payload);
      setShowModal(false);
      setNewThread({ title: '', body: '', category: 'General' });
      fetchThreads();
    } catch (err) {
      alert('Failed to create thread: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setIsSubmittingComment(true);
    try {
      await api.post(`/forum/threads/${selectedThread.id}/comments`, { body: newComment });
      setNewComment('');
      // Refresh thread to show new comment
      await fetchThreadDetail(selectedThread.id);
    } catch (err) {
      alert('Failed to add comment: ' + (err.response?.data?.error || 'Unknown error'));
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    try {
      await api.delete(`/forum/comments/${commentId}`);
      // Refresh thread to update comments
      await fetchThreadDetail(selectedThread.id);
    } catch (err) {
      alert('Failed to delete comment: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  const handleModerate = async (threadId, action) => {
    const actionText = action === 'LOCK' ? 'lock' : action === 'UNLOCK' ? 'unlock' : 'delete';
    if (!window.confirm(`Are you sure you want to ${actionText} this thread?`)) {
      return;
    }

    try {
      await api.post('/forum/moderate', { thread_id: threadId, action });
      
      if (action === 'DELETE') {
        alert(`Thread deleted successfully`); // fix "deleteed"
        setSelectedThread(null);
        fetchThreads();
      } else {
        alert(`Thread ${actionText}ed successfully`); // fix "deleteed"
        // Refresh thread detail and list
        if (selectedThread && selectedThread.id === threadId) {
          await fetchThreadDetail(threadId);
        }
        fetchThreads();
      }
    } catch (err) {
      alert('Moderation failed: ' + (err.response?.data?.error || 'Unknown error'));
    }
  };

  const formatDate = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      timeZone: 'UTC'
    });
  };

  // Thread List View
  if (!selectedThread) {
    return (
      <div className="p-8 max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Community Forum</h1>
            <p className="text-gray-500 text-sm mt-1">
              {user.role === 'manager' && '👔 Manager View - You can moderate threads'}
              {user.role === 'chef' && '👨‍🍳 Chef Community'}
              {user.role === 'delivery' && '🚗 Driver Community'}
              {(user.role === 'customer' || user.role === 'vip') && 'Share your dining experiences'}
            </p>
          </div>
          <button 
            onClick={() => setShowModal(true)}
            className="bg-primary-red text-white px-6 py-2 rounded-full font-bold hover:bg-red-700 transition shadow-md"
          >
            + New Discussion
          </button>
        </div>

        <div className="space-y-4">
          {threads.length === 0 ? (
            <div className="bg-white p-8 rounded-xl shadow text-center text-gray-500">
              <p className="text-lg">No discussions yet. Be the first to start one!</p>
            </div>
          ) : (
            threads.map(thread => (
              <div 
                key={thread.id} 
                className={`bg-white p-6 rounded-xl shadow border hover:shadow-md transition cursor-pointer ${thread.is_locked ? 'border-red-200 bg-red-50' : 'border-gray-100'}`}
                onClick={() => fetchThreadDetail(thread.id)}
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                      {thread.title}
                      {thread.is_locked && <span className="bg-red-600 text-white text-xs px-2 py-0.5 rounded">🔒 LOCKED</span>}
                    </h3>
                    <p className="text-gray-500 text-sm mt-1">
                      Posted by <span className="font-semibold text-gray-700">{thread.author}</span>
                      {' • '}
                      <span className="text-gray-400">{formatDate(thread.created_at)}</span>
                    </p>
                  </div>
                  
                  {/* Manager Moderation Controls */}
                  {user.role === 'manager' && (
                    <div className="flex gap-2 ml-4" onClick={(e) => e.stopPropagation()}>
                      {!thread.is_locked ? (
                        <button
                          onClick={() => handleModerate(thread.id, 'LOCK')}
                          className="bg-yellow-500 text-white px-3 py-1 rounded text-sm font-bold hover:bg-yellow-600 transition"
                          title="Lock this thread"
                        >
                          🔒 Lock
                        </button>
                      ) : (
                        <button
                          onClick={() => handleModerate(thread.id, 'UNLOCK')}
                          className="bg-green-500 text-white px-3 py-1 rounded text-sm font-bold hover:bg-green-600 transition"
                          title="Unlock this thread"
                        >
                          🔓 Unlock
                        </button>
                      )}
                      <button
                        onClick={() => handleModerate(thread.id, 'DELETE')}
                        className="bg-red-600 text-white px-3 py-1 rounded text-sm font-bold hover:bg-red-700 transition"
                        title="Delete this thread"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  )}
                </div>
                <p className="mt-4 text-gray-700 line-clamp-2">{thread.body}</p>
                <div className="mt-3 flex items-center gap-4 text-sm text-gray-500">
                  <span>💬 {thread.comment_count} {thread.comment_count === 1 ? 'comment' : 'comments'}</span>
                  <span className="text-blue-600 font-semibold">Click to view discussion →</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Create Thread Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white p-8 rounded-2xl w-full max-w-lg shadow-2xl">
              <h2 className="text-2xl font-bold mb-4">Start a Discussion</h2>
              <form onSubmit={handleSubmitThread} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Topic Category</label>
                  <select 
                    className="w-full border p-3 rounded-lg focus:ring-2 focus:ring-primary-red outline-none bg-white"
                    value={newThread.category}
                    onChange={e => setNewThread({...newThread, category: e.target.value})}
                  >
                    <option value="General">General Discussion</option>
                    <option value="Chef">👨‍🍳 Chef Performance</option>
                    <option value="Dish">🍕 Dish / Menu Item</option>
                    <option value="Delivery">🚚 Delivery Service</option>
                  </select>
                </div>
                
                <input 
                  placeholder="Topic Title" 
                  className="w-full border p-3 rounded-lg focus:ring-2 focus:ring-primary-red outline-none"
                  value={newThread.title}
                  onChange={e => setNewThread({...newThread, title: e.target.value})}
                  required
                />
                <textarea 
                  placeholder="What's on your mind?" 
                  rows="4"
                  className="w-full border p-3 rounded-lg focus:ring-2 focus:ring-primary-red outline-none"
                  value={newThread.body}
                  onChange={e => setNewThread({...newThread, body: e.target.value})}
                  required
                />
                <div className="flex gap-3 justify-end mt-4">
                  <button type="button" onClick={() => setShowModal(false)} className="text-gray-600 hover:text-gray-800 font-semibold">Cancel</button>
                  <button type="submit" className="bg-primary-red text-white px-6 py-2 rounded-lg font-bold hover:bg-red-700">Post</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Thread Detail View with Comments
  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Back Button */}
      <button 
        onClick={() => setSelectedThread(null)}
        className="mb-6 flex items-center text-gray-600 hover:text-gray-800 font-semibold transition"
      >
        ← Back to Discussions
      </button>

      {/* Thread Detail */}
      <div className={`bg-white p-8 rounded-xl shadow-lg border ${selectedThread.is_locked ? 'border-red-200 bg-red-50' : 'border-gray-200'}`}>
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
              {selectedThread.title}
              {selectedThread.is_locked && <span className="bg-red-600 text-white text-sm px-3 py-1 rounded">🔒 LOCKED</span>}
            </h1>
            <p className="text-gray-500 text-sm mt-2">
              Posted by <span className="font-semibold text-gray-700">{selectedThread.author}</span>
              {' • '}
              <span className="text-gray-400">{formatDate(selectedThread.created_at)}</span>
            </p>
          </div>

          {/* Manager Controls */}
          {user.role === 'manager' && (
            <div className="flex gap-2">
              {!selectedThread.is_locked ? (
                <button
                  onClick={() => handleModerate(selectedThread.id, 'LOCK')}
                  className="bg-yellow-500 text-white px-3 py-2 rounded text-sm font-bold hover:bg-yellow-600 transition"
                >
                  🔒 Lock
                </button>
              ) : (
                <button
                  onClick={() => handleModerate(selectedThread.id, 'UNLOCK')}
                  className="bg-green-500 text-white px-3 py-2 rounded text-sm font-bold hover:bg-green-600 transition"
                >
                  🔓 Unlock
                </button>
              )}
              <button
                onClick={() => handleModerate(selectedThread.id, 'DELETE')}
                className="bg-red-600 text-white px-3 py-2 rounded text-sm font-bold hover:bg-red-700 transition"
              >
                🗑️ Delete
              </button>
            </div>
          )}
        </div>

        <p className="text-gray-700 text-lg leading-relaxed whitespace-pre-wrap">{selectedThread.body}</p>

        {selectedThread.is_locked && (
          <div className="mt-4 bg-red-100 border border-red-200 text-red-700 p-3 rounded-lg text-sm">
            ⚠️ This thread has been locked by a moderator. No new comments are allowed.
          </div>
        )}
      </div>

      {/* Comments Section */}
      <div className="mt-8">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">
          Comments ({selectedThread.comments.length})
        </h2>

        {/* Comment List */}
        <div className="space-y-4 mb-6">
          {selectedThread.comments.length === 0 ? (
            <div className="bg-gray-50 p-6 rounded-lg text-center text-gray-500">
              <p>No comments yet. {!selectedThread.is_locked && 'Be the first to comment!'}</p>
            </div>
          ) : (
            selectedThread.comments.map(comment => (
              <div key={comment.id} className="bg-white p-4 rounded-lg shadow border border-gray-200">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-bold text-gray-800">{comment.author}</span>
                      <span className="text-gray-400 text-sm">{formatDate(comment.created_at)}</span>
                    </div>
                    <p className="text-gray-700 whitespace-pre-wrap">{comment.body}</p>
                  </div>
                  
                  {/* Delete button - show if user is author OR manager */}
                  {(comment.author_id === user.id || user.role === 'manager') && (
                    <button
                      onClick={() => handleDeleteComment(comment.id)}
                      className="ml-4 text-red-500 hover:text-red-700 text-sm font-semibold"
                      title="Delete comment"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add Comment Form - Only show if thread is not locked */}
        {!selectedThread.is_locked && (
          <form onSubmit={handleSubmitComment} className="bg-white p-6 rounded-lg shadow border border-gray-200">
            <h3 className="text-lg font-bold text-gray-800 mb-3">Add a Comment</h3>
            <textarea
              placeholder="Share your thoughts..."
              rows="3"
              className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              required
            />
            <div className="flex justify-end mt-3">
              <button
                type="submit"
                disabled={isSubmittingComment}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition disabled:opacity-50"
              >
                {isSubmittingComment ? 'Posting...' : 'Post Comment'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default Forum;