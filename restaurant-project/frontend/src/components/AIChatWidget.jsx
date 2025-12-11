import React, { useState } from 'react';
import api from '../api';
import Modal from './Modal';

const AIChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [showFlagModal, setShowFlagModal] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [pendingFlag, setPendingFlag] = useState(null); // Stores {q, a} to be flagged
  const [messages, setMessages] = useState([
    { role: 'llm', text: 'Hi! I am the W Restaurant AI. Ask me about our menu or hours!' }
  ]);
  const [input, setInput] = useState('');

  const sendMessage = async () => {
    if (!input.trim()) return;
    
    const newHistory = [...messages, { role: 'user', text: input }];
    setMessages(newHistory);
    setInput('');
    
    try {
      const res = await api.post('/ai/chat', { question: input });
      // Store author_id in the message object for flagging later
      setMessages([...newHistory, { 
          role: res.data.source, 
          text: res.data.answer, 
          author_id: res.data.author_id 
      }]);
    } catch (err) {
      setMessages([...newHistory, { role: 'llm', text: "Sorry, I'm having trouble connecting right now." }]);
    }
  };

  const handleRate = async (rating, question, answer, author_id) => {
    if (rating === 1) {
      // Likes go straight through
      try {
        await api.post('/ai/rate_response', { rating, question, answer });
      } catch (err) { console.error("Rating failed"); }
    } else {
      // Dislikes open the modal
      setPendingFlag({ question, answer, author_id }); // Store author_id
      setShowFlagModal(true);
    }
  };

  const submitFlag = async () => {
    if (!pendingFlag) return;
    try {
      await api.post('/ai/rate_response', { 
        rating: 0, 
        question: pendingFlag.question, 
        answer: pendingFlag.answer,
        reason: flagReason,
        kb_author_id: pendingFlag.author_id
      });
      setShowFlagModal(false);
      setFlagReason('');
      setPendingFlag(null);
      alert("Response flagged. Thank you for helping us improve.");
    } catch (err) {
      alert("Failed to submit flag.");
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {!isOpen && (
        <button 
          onClick={() => setIsOpen(true)}
          className="bg-blue-600 text-white p-4 rounded-full shadow-lg hover:bg-blue-700 transition transform hover:scale-105"
        >
          💬 AI Help
        </button>
      )}

      {isOpen && (
        <div className="bg-white w-80 h-96 rounded-xl shadow-2xl flex flex-col border border-gray-200">
          {/* Header */}
          <div className="bg-blue-600 text-white p-3 rounded-t-xl flex justify-between items-center">
            <span className="font-bold">Virtual Assistant</span>
            <button onClick={() => setIsOpen(false)} className="text-white hover:text-gray-200">✕</button>
          </div>

          {/* Messages */}
          <div className="flex-1 p-3 overflow-y-auto space-y-3 bg-gray-50">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`max-w-[80%] p-2 rounded-lg text-sm ${m.role === 'user' ? 'bg-blue-500 text-white' : 'bg-white border text-gray-800'}`}>
                  {m.text}
                </div>
                {/* FIX: Show rating buttons for BOT messages */}
                {m.role === 'bot' && (
                  <div className="flex gap-2 mt-1 ml-1">
                    <button 
                      onClick={() => handleRate(1, messages[i-1]?.text, m.text)} 
                      className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded hover:bg-green-200"
                    >
                      👍 Good
                    </button>
                    <button 
                      onClick={() => handleRate(0, messages[i-1]?.text, m.text, m.author_id)}
                      className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded hover:bg-red-200"
                    >
                      👎 Flag (0)
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Input */}
          <div className="p-3 border-t flex gap-2 bg-white rounded-b-xl">
            <input 
              className="flex-1 border rounded-full px-3 py-1 text-sm focus:outline-none focus:border-blue-500"
              placeholder="Ask a question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
            />
            <button onClick={sendMessage} className="text-blue-600 font-bold text-sm">Send</button>
          </div>
        </div>
      )}

      <Modal isOpen={showFlagModal} onClose={() => setShowFlagModal(false)} title="🚩 Report Issue">
        <p className="text-gray-600 mb-4 text-sm">
          You are flagging this AI response as inappropriate or incorrect. Please tell the manager why:
        </p>
        <textarea
          className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-red-500 outline-none mb-4"
          rows="3"
          placeholder="e.g. It suggested putting metal in the microwave..."
          value={flagReason}
          onChange={(e) => setFlagReason(e.target.value)}
        />
        <button 
          onClick={submitFlag}
          className="w-full bg-red-600 text-white py-2 rounded-lg font-bold hover:bg-red-700 transition"
        >
          Submit Report
        </button>
      </Modal>
    </div>
  );
};

export default AIChatWidget;