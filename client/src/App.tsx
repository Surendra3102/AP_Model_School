import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";

import "./App.css";

const Login = lazy(() => import("./pages/Login"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const PrincipalDashboard = lazy(() => import("./pages/PrincipalDashboard"));
const StaffDashboard = lazy(() => import("./pages/StaffDashboard"));

function App() {
  return (
    <Suspense fallback={<p className="school-page-loading" role="status">Loading page?</p>}>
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
    </Suspense>
  );
}

export default App;