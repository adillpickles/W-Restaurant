import React, { useState } from 'react';
import api from '../api';

const AIChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'bot', text: 'Hi! I am the W Restaurant AI. Ask me about our menu or hours!' }
  ]);
  const [input, setInput] = useState('');

  const sendMessage = async () => {
    if (!input.trim()) return;
    
    const newHistory = [...messages, { role: 'user', text: input }];
    setMessages(newHistory);
    setInput('');
    
    try {
      const res = await api.post('/ai/chat', { question: input });
      setMessages([...newHistory, { role: 'bot', text: res.data.answer }]);
    } catch (err) {
      setMessages([...newHistory, { role: 'bot', text: "Sorry, I'm having trouble connecting right now." }]);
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
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] p-2 rounded-lg text-sm ${m.role === 'user' ? 'bg-blue-500 text-white' : 'bg-white border text-gray-800'}`}>
                  {m.text}
                </div>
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
    </div>
  );
};

export default AIChatWidget;