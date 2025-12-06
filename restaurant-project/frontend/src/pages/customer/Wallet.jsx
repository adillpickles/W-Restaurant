import React, { useState } from 'react';
// Note: In a real app we would have an API endpoint to deposit. 
// For this demo, we can just "mock" update the local state or assume an endpoint exists.

const Wallet = () => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [amount, setAmount] = useState('');

  const handleDeposit = () => {
    // Simulating a deposit API call
    const newBalance = user.wallet + parseFloat(amount);
    const updatedUser = { ...user, wallet: newBalance };
    
    // Update Local Storage
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    setAmount('');
    alert(`Successfully deposited $${amount}`);
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">My Wallet</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Balance Card */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-800 text-white rounded-2xl p-8 shadow-xl">
          <p className="text-blue-100 uppercase tracking-wider text-sm font-semibold">Current Balance</p>
          <h2 className="text-5xl font-bold mt-2">${user.wallet.toFixed(2)}</h2>
          <div className="mt-8 flex gap-4">
             <div className="bg-white/20 px-4 py-2 rounded-lg backdrop-blur-sm">
                <p className="text-xs text-blue-100">Status</p>
                <p className="font-bold">Active</p>
             </div>
             <div className="bg-white/20 px-4 py-2 rounded-lg backdrop-blur-sm">
                <p className="text-xs text-blue-100">Account Type</p>
                <p className="font-bold">{user.role.toUpperCase()}</p>
             </div>
          </div>
        </div>

        {/* Deposit Form */}
        <div className="bg-white p-8 rounded-2xl shadow-lg border border-gray-100">
          <h3 className="text-xl font-bold text-gray-800 mb-6">Deposit Funds</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-gray-600 text-sm mb-2">Amount ($)</label>
              <input 
                type="number" 
                value={amount}
                onChange={e => setAmount(e.target.value)}
                className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="100.00"
              />
            </div>
            <button 
              onClick={handleDeposit}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition"
            >
              Deposit Funds
            </button>
            <p className="text-xs text-gray-500 text-center">
              * This is a demo transaction. No real money is moved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Wallet;