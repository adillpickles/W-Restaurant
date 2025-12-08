import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

// Pages (We will create these in the next batch)
import Landing from './pages/Landing';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import CustomerHome from './pages/customer/CustomerHome';
import Menu from './pages/customer/Menu';
import Wallet from './pages/customer/Wallet';
import Forum from './pages/Forum';
import ManagerDashboard from './pages/staff/ManagerDashboard';
import ChefDashboard from './pages/staff/ChefDashboard';
import DriverDashboard from './pages/staff/DriverDashboard';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-100 font-sans text-gray-900">
        <Navbar />
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Customer Routes */}
          <Route path="/customer" element={<ProtectedRoute role="customer"><CustomerHome /></ProtectedRoute>} />
          <Route path="/customer/menu" element={<ProtectedRoute role="customer"><Menu /></ProtectedRoute>} />
          <Route path="/customer/wallet" element={<ProtectedRoute role="customer"><Wallet /></ProtectedRoute>} />
          <Route path="/forum" element={<ProtectedRoute roles={['customer', 'vip', 'manager', 'chef', 'delivery']}><Forum /></ProtectedRoute>} />

          {/* Staff Routes */}
          <Route path="/manager" element={<ProtectedRoute role="manager"><ManagerDashboard /></ProtectedRoute>} />
          <Route path="/chef" element={<ProtectedRoute role="chef"><ChefDashboard /></ProtectedRoute>} />
          <Route path="/driver" element={<ProtectedRoute role="delivery"><DriverDashboard /></ProtectedRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;