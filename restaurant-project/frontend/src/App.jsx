import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Landing'; // If your landing page is Landing.jsx, keep this import as Landing
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import CustomerHome from './pages/customer/CustomerHome';
import Menu from './pages/customer/Menu';
import Wallet from './pages/customer/Wallet';
import Forum from './pages/Forum';
import ManagerHome from './pages/manager/ManagerHome';
import ChefHome from './pages/chef/ChefHome';
import DeliveryHome from './pages/delivery/DeliveryHome';
import FileFeedback from './pages/shared/FileFeedback';
import MyFeedback from './pages/shared/MyFeedback';
import KnowledgeBase from './pages/shared/KnowledgeBase'; // NEW
// import Chatbot from './pages/customer/Chatbot';  // DELETE THIS LINE
import Settings from './pages/auth/Settings'; // NEW

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-100 font-sans text-gray-900">
        <Navbar />
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Customer Routes */}
          <Route path="/customer" element={<ProtectedRoute role="customer"><CustomerHome /></ProtectedRoute>} />
          {/* FIX: Make Menu public so Visitors can see it */}
          <Route path="/menu" element={<Menu />} /> 
          <Route path="/customer/wallet" element={<ProtectedRoute role="customer"><Wallet /></ProtectedRoute>} />
          <Route path="/customer/file-feedback" element={<ProtectedRoute role="customer"><FileFeedback /></ProtectedRoute>} />
          <Route path="/customer/feedback" element={<ProtectedRoute role="customer"><MyFeedback /></ProtectedRoute>} />

          {/* Chef Routes */}
          <Route path="/settings" element={<ProtectedRoute roles={['customer', 'vip', 'chef', 'delivery', 'manager', 'demoted_chef', 'demoted_delivery']}><Settings /></ProtectedRoute>} />
          <Route path="/chef" element={<ProtectedRoute roles={['chef', 'demoted_chef']}><ChefHome /></ProtectedRoute>} />
          <Route path="/chef/file-feedback" element={<ProtectedRoute roles={['chef', 'demoted_chef']}><FileFeedback /></ProtectedRoute>} />
          <Route path="/chef/feedback" element={<ProtectedRoute roles={['chef', 'demoted_chef']}><MyFeedback /></ProtectedRoute>} />

          {/* Delivery Routes */}
          <Route path="/delivery" element={<ProtectedRoute roles={['delivery', 'demoted_delivery']}><DeliveryHome /></ProtectedRoute>} />
          <Route path="/delivery/file-feedback" element={<ProtectedRoute roles={['delivery', 'demoted_delivery']}><FileFeedback /></ProtectedRoute>} />
          <Route path="/delivery/feedback" element={<ProtectedRoute roles={['delivery', 'demoted_delivery']}><MyFeedback /></ProtectedRoute>} />

          {/* Manager Routes */}
          <Route path="/manager" element={<ProtectedRoute role="manager"><ManagerHome /></ProtectedRoute>} />

          {/* NEW: Knowledge Base (Chefs & Delivery) */}
          <Route path="/staff/kb" element={<ProtectedRoute roles={['chef', 'delivery', 'manager', 'demoted_chef', 'demoted_delivery']}><KnowledgeBase /></ProtectedRoute>} />

          {/* Forum - All Roles */}
          <Route path="/forum" element={<ProtectedRoute roles={['customer', 'vip', 'manager', 'chef', 'delivery', 'demoted_chef', 'demoted_delivery']}><Forum /></ProtectedRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;