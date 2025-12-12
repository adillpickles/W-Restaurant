import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import Modal from '../../components/Modal'; // Import the new modal


// Image component with fallback for missing or error images
const ImageWithFallback = ({ src, alt, className }) => {
    const [imgSrc, setImgSrc] = useState(src || 'https://placehold.co/500x300/e2e8f0/64748b?text=No+Image');
    return (
        <img 
            src={imgSrc} 
            alt={alt} 
            className={className}
            onError={() => setImgSrc('https://placehold.co/500x300/e2e8f0/64748b?text=Image+Error')}
        />
    );
};

const Menu = () => {
  const [dishes, setDishes] = useState([]);
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));
  const [loading, setLoading] = useState(true);
  const [selectedChef, setSelectedChef] = useState(null); // For Modal
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  // Auto-fill address from profile, or leave empty to prompt user
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  
  // ✅ FIX: Make cart user-specific
  // FIX: Handle Visitor cart (user is null) 
  const cartKey = user ? `cart_${user.id}` : 'cart_guest';
  
  const [cart, setCart] = useState(() => {
    const savedCart = localStorage.getItem(cartKey);
    return savedCart ? JSON.parse(savedCart) : [];
  });

  useEffect(() => {
    const fetchMenu = async () => {
      try {
        const res = await api.get('/orders/menu');
        setDishes(res.data);
      } catch (err) {
        console.error('Failed to load menu');
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, []);

  // ✅ FIX: Save to user-specific cart key
  useEffect(() => {
    localStorage.setItem(cartKey, JSON.stringify(cart));
  }, [cart, cartKey]);

  const addToCart = (dish) => {
    setCart([...cart, dish]);
  };

  const removeFromCart = (index) => {
    const newCart = [...cart];
    newCart.splice(index, 1);
    setCart(newCart);
  };

  const handleAiSummary = async (dishId) => {
    // Show a loading state
    const originalText = document.getElementById(`summary-btn-${dishId}`).innerText;
    document.getElementById(`summary-btn-${dishId}`).innerText = "🤖 Thinking...";
    
    try {
      const res = await api.get(`/ai/dish_summary/${dishId}`);
      alert(`✨ AI Summary for this dish:\n\n${res.data.summary}`);
    } catch (err) {
      alert("Failed to get summary.");
    } finally {
      document.getElementById(`summary-btn-${dishId}`).innerText = originalText;
    }
  };

  // Triggered by button, opens modal
  const handleCheckoutClick = () => {
    setShowConfirmModal(true);
  };

  // Actual API call
  const confirmAndPlaceOrder = async () => {
    setShowConfirmModal(false); // Close modal
    try {
      const res = await api.post('/orders/place', { items: cart, address: deliveryAddress });
      alert(`Success! Order #${res.data.order_id} placed. ${res.data.vip_message}`);
      // ✅ FIX: Clear user-specific cart
      setCart([]);
      localStorage.removeItem(cartKey);
      const updatedUser = { ...user, wallet: res.data.new_balance };
      if (res.data.vip_status) {
          updatedUser.role = 'vip';
          updatedUser.vip_orders_count = res.data.vip_orders_count;
          }
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (err) {
      if (err.response?.data?.warning_issued) {
        alert(`❌ ORDER REJECTED: ${err.response.data.error}\n\n⚠️ ${err.response.data.message}\nTotal Warnings: ${err.response.data.current_warnings}`);
        const updatedUser = { ...user, warnings: err.response.data.current_warnings };
        // If user is banned (403), force immediate cleanup
        if (err.response.status === 403) {
            localStorage.clear();
            window.location.href = '/login';
            return;
        }

        if (err.response?.data?.demote_vip) updatedUser.role = 'customer';
        localStorage.setItem('user', JSON.stringify(updatedUser));
        setUser(updatedUser);
      } else {
        alert(`Order failed. ${err.response.data.error}`);
      }
    }
  };

  // ✅ NEW: Redeem Points Handler
  const handleRedeem = async () => {
    try {
      const res = await api.post('/orders/redeem_points');
      alert(res.data.message);
      // Update local user state with new balance and points
      const updatedUser = { ...user, points: res.data.new_points, wallet: res.data.new_balance };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch (err) {
      alert(err.response?.data?.error || "Redemption failed");
    }
  };

  const subtotal = cart.reduce((acc, item) => acc + item.price, 0);
  
  // Discount Logic: 50% for New Users (0 previous orders), 5% for VIP
  let discount = 0;
  let discountLabel = "";

  if (user && user.orders_count === 0) {
      discount = subtotal * 0.50;
      discountLabel = "🎉 New User Discount (50%)";
  } else if (user?.role === 'vip') {
      discount = subtotal * 0.05;
      discountLabel = "⭐ VIP Discount (5%)";
  }

  const total = subtotal - discount;

  // Find Top Rated Chef from the dishes
  const topChefDish = dishes.reduce((prev, current) => {
    return (prev.chef_rating > current.chef_rating) ? prev : current;
  }, dishes[0] || {});

  return (
    <div className="p-8 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Featured Top Chef Section */}
      {!loading && topChefDish && topChefDish.chef_name && (
        <div className="lg:col-span-3 bg-gradient-to-r from-gray-900 to-gray-800 rounded-2xl p-8 text-white shadow-2xl flex items-center justify-between">
            <div>
                <span className="bg-yellow-500 text-black text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide">
                    🏆 Top Rated Chef
                </span>
                <h2 className="text-4xl font-bold mt-4">Chef {topChefDish.chef_name}</h2>
                <p className="text-gray-300 mt-2 text-lg">
                    Rating: <span className="text-yellow-400 font-bold">{topChefDish.chef_rating?.toFixed(1)} ⭐</span>
                </p>
                <p className="text-gray-400 text-sm mt-1">Check out their signature dishes below!</p>
            </div>
            <div className="hidden md:block">
                 <img 
                    src={topChefDish.chef_profile_pic || "https://cdn-icons-png.flaticon.com/512/3461/3461980.png"} 
                    alt="Chef" 
                    className="w-32 h-32 rounded-full border-4 border-yellow-500 object-cover shadow-lg"
                 />
            </div>
        </div>
      )}
      {loading ? (
        <p className="text-center text-gray-500">Loading menu...</p>
      ) : (
        <>
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            {dishes.map((dish, index) => {
              // FIX: Hide VIP dishes if user is not VIP (and not Chef/Manager)
              if (dish.is_vip_only && (!user || user.role !== 'vip')) return null;

              return (
                <div key={dish.id} className="bg-white rounded-xl shadow overflow-hidden hover:shadow-lg transition relative">
                  {/* FIX: Show Popular Badge for Top 3 items if user is a Visitor */}
                  {!user && index < 3 && (
                    <div className="absolute top-2 right-2 bg-yellow-400 text-yellow-900 text-xs font-bold px-3 py-1 rounded-full shadow-md z-10">
                      🔥 Most Popular
                    </div>
                  )}
                  <ImageWithFallback src={dish.image_url} alt={dish.name} className="w-full h-48 object-cover" />
                  <div className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-xl font-bold text-gray-800">{dish.name}</h3>
                        {/* ✅ NEW: Clickable Chef Name */}
                        <button 
                          onClick={() => setSelectedChef({ name: dish.chef_name, rating: dish.chef_rating, specialty: dish.chef_specialty, bio: dish.chef_bio })}
                          className="text-xs text-blue-600 italic mt-1 hover:underline text-left"
                        >
                          👨‍🍳 Chef {dish.chef_name} (See Profile)
                        </button>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded font-bold">${dish.price}</span>
                        {/* ✅ NEW: AI Summary Button */}
                        <button 
                          id={`summary-btn-${dish.id}`}
                          onClick={() => handleAiSummary(dish.id)}
                          className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded border border-purple-200 hover:bg-purple-200 transition"
                        >
                          ✨ AI Summary
                        </button>
                      </div>
                    </div>
                    <p className="text-gray-500 mt-2 text-sm">{dish.description}</p>
                    <button 
                      onClick={() => addToCart(dish)}
                      className="mt-4 w-full bg-primary-red text-white py-2 rounded-lg font-bold hover:bg-red-700 transition"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-glass-white backdrop-blur-md rounded-xl shadow-xl border border-white/40 p-6 h-fit sticky top-24">
            <h2 className="text-2xl font-bold mb-4 text-gray-800 border-b pb-2">Your Order</h2>
            {cart.length === 0 ? (
              <p className="text-gray-500 italic">Your cart is empty.</p>
            ) : (
              <div className="space-y-4">
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {cart.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-sm">
                      <span>{item.name}</span>
                      <div className="flex items-center gap-3">
                        <span>${item.price}</span>
                        <button onClick={() => removeFromCart(idx)} className="text-red-500 hover:text-red-700">✕</button>
                      </div>
                    </div>
                  ))}
                </div>
                {/* ✅ NEW: Points Redemption UI */}
                {user && (
                  <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200 mt-4 text-center">
                    <p className="text-yellow-800 text-sm font-bold mb-1">
                      🌟 You have {user.points || 0} Points
                    </p>
                    {user.points >= 100 ? (
                      <button 
                        onClick={handleRedeem}
                        className="w-full bg-yellow-400 text-yellow-900 text-xs py-1 rounded font-bold hover:bg-yellow-500 transition"
                      >
                        Redeem 100 pts for $10
                      </button>
                    ) : (
                      <p className="text-xs text-yellow-600">Earn {100 - (user.points || 0)} more to get $10 off!</p>
                    )}
                  </div>
                )}
                <div className="border-t pt-4 space-y-2">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  {/* Show Discount if applicable */}
                  {discount > 0 && (
                    <div className="flex justify-between text-green-600 font-bold animate-pulse">
                      <span>{discountLabel}</span>
                      <span>-${discount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xl font-bold text-gray-900 pt-2 border-t">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                </div>

                {/* FIX: Show Login button for Visitors, Place Order for Users */}
                {!user ? (
                  <Link to="/login" className="block w-full bg-primary-red text-white text-center py-3 rounded-lg font-bold hover:bg-red-700 transition shadow-lg">
                    Log in to Order
                  </Link>
                ) : (
                  <>
                    <button 
                      onClick={handleCheckoutClick}
                      className={`w-full py-3 rounded-lg font-bold text-white transition shadow-lg ${user.wallet < total ? 'bg-red-500 hover:bg-red-600 animate-pulse' : 'bg-green-600 hover:bg-green-700'}`}
                    >
                      {user.wallet < total ? `Checkout (⚠️ Risky: Insufficient Funds)` : 'Proceed to Checkout'}
                    </button>
                    <p className="text-xs text-center text-gray-500 mt-2">
                      Available Wallet Balance: ${user.wallet.toFixed(2)}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Chef Profile Modal */}
      <Modal isOpen={!!selectedChef} onClose={() => setSelectedChef(null)} title="👨‍🍳 Chef Profile">
        {selectedChef && (
          <div className="text-center">
            <div className="w-24 h-24 bg-gray-200 rounded-full mx-auto mb-4 flex items-center justify-center text-4xl shadow-inner">
              👨‍🍳
            </div>
            <h2 className="text-2xl font-bold text-gray-800">{selectedChef.name}</h2>
            <p className="text-purple-600 font-bold text-sm uppercase tracking-wide mt-1">{selectedChef.specialty || 'Culinary Artist'}</p>
            <div className="flex justify-center gap-1 my-3 text-yellow-400 text-xl">
              {'⭐'.repeat(Math.round(selectedChef.rating || 5))}
            </div>
            <p className="text-gray-600 italic leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-100">
              "{selectedChef.bio || 'No bio available.'}"
            </p>
          </div>
        )}
      </Modal>

      {/* Confirm Order Modal */}
      <Modal isOpen={showConfirmModal} onClose={() => setShowConfirmModal(false)} title="Confirm Your Order">
        <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <h4 className="font-bold text-gray-700 mb-2">Delivery Details</h4>
                <p className="text-sm mb-2"><strong>Name:</strong> {user?.username}</p>
                
                <label className="text-sm font-bold block mb-1">Delivery Address:</label>
                <input 
                    className={`w-full border p-2 rounded text-sm ${!deliveryAddress ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter delivery address..."
                />
                {!user?.address && (
                    <p className="text-xs text-blue-600 mt-1">
                        ℹ️ Tip: Go to <Link to="/settings" className="underline">Settings</Link> to save a default address.
                    </p>
                )}
            </div>
            
            <div className="border-t pt-2">
                <div className="flex justify-between font-bold text-lg">
                    <span>Total:</span>
                    <span>${total.toFixed(2)}</span>
                </div>
                {user?.wallet < total && (
                    <p className="text-red-500 text-xs mt-1">⚠️ Warning: Insufficient funds. This action will flag your account.</p>
                )}
            </div>

            <button 
                onClick={confirmAndPlaceOrder}
                className="w-full bg-green-600 text-white py-3 rounded-lg font-bold hover:bg-green-700 shadow-lg"
            >
                ✅ Confirm & Place Order
            </button>
        </div>
      </Modal>
    </div>
  );
};

export default Menu;