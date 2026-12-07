import { Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import PrincipalDashboard from "./pages/PrincipalDashboard";
import StaffDashboard from "./pages/StaffDashboard";

import "./App.css";

function App() {
  return (
    <Routes>

      {/* Public Home Page */}
      <Route
        path="/"
        element={
          <>
            <Navbar />
            <Home />
            <Footer />
          </>
        }
      />

      {/* Public Login Page */}
      <Route
        path="/login"
        element={<Login />}
      />

      {/* Principal Password Recovery */}
      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      {/* Principal Protected Route */}
      <Route
        path="/principal"
        element={
          <ProtectedRoute allowedRole="principal">
            <PrincipalDashboard />
          </ProtectedRoute>
        }
      />

      {/* Staff Protected Route */}
      <Route
        path="/staff"
        element={
          <ProtectedRoute allowedRole="staff">
            <StaffDashboard />
          </ProtectedRoute>
        }
      />

      {/* 404 Page */}
      <Route
        path="*"
        element={<h1>404 - Page Not Found</h1>}
      />

    </Routes>
  );
}

export default App;