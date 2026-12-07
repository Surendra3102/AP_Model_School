
import { useState, useRef, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { API_URL } from "../services/api";

import {
  GraduationCap,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Users,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  LoaderCircle,
  CheckCircle,
  BookOpen,
  LayoutDashboard,
  CalendarCheck,
} from "lucide-react";

import "./Login.css";

type LoginRole = "principal" | "staff";

type LoginResponse = {
  success: boolean;
  message: string;
  token?: string;
  user?: {
    id: number;
    username: string;
    role: string;
  };
};

function Login() {
  const navigate = useNavigate();

  const [role, setRole] = useState<LoginRole>("principal");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submitting = useRef(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Handle role selection
  const handleRoleChange = (
  selectedRole: LoginRole
) => {
  setRole(selectedRole);
  setError("");
  setShowPassword(false);
};

  // Handle login submission
  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (submitting.current) return;

    setError("");

    // Validate username
    if (!username.trim()) {
      setError("Please enter your username.");
      usernameRef.current?.focus();
      return;
    }

    // Validate password
    if (!password.trim()) {
      setError("Please enter your password.");
      passwordRef.current?.focus();
      return;
    }

    try {
      submitting.current = true;
      setLoading(true);

      const response = await fetch(
        `${API_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username: username.trim(),
            password,
            role,
          }),
        }
      );

      const data: LoginResponse = await response.json();

      if (!response.ok || !data.success) {
        setError(
          data.message || "Login failed. Please try again."
        );
        return;
      }

      if (!data.token || !data.user) {
        setError("Invalid response from server.");
        return;
      }

      // Validate the authenticated role
      if (
        data.user.role !== "principal" &&
        data.user.role !== "staff"
      ) {
        setError("Unknown user role.");
        return;
      }

      if (data.user.role !== role) {
        setError("Please select the correct login role.");
        return;
      }

      // Preserve existing authentication storage
      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem(
        "user",
        JSON.stringify(data.user)
      );

      // Redirect using the authenticated role
      if (data.user.role === "principal") {
        navigate("/principal", { replace: true });
      } else {
        navigate("/staff", { replace: true });
      }

    } catch (err) {
      console.error("Login error:", err);

      setError(
        "Unable to complete login. Please check whether the backend is running and try again."
      );
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="login-page">

      <div className="login-layout">

        {/* LEFT BRANDING PANEL */}
        <section className="login-brand-panel">

          <div className="login-brand-header">
            <div className="login-brand-logo">
              <GraduationCap size={36} aria-hidden="true" />
            </div>

            <div>
              <h2>AP MODEL SCHOOL</h2>
              <p>School Management System</p>
            </div>
          </div>

          <div className="login-brand-content">

            <span className="login-brand-tag">
              DIGITAL SCHOOL PORTAL
            </span>

            <h2>
              Empowering Education.
              <span> Simplifying Management.</span>
            </h2>

            <p className="login-brand-description">
              A unified platform to manage students,
              staff, attendance and school operations
              efficiently.
            </p>

            <div className="login-feature-list">

              <div className="login-feature">
                <LayoutDashboard size={21} aria-hidden="true" />
                <span>Smart Management Dashboard</span>
              </div>

              <div className="login-feature">
                <BookOpen size={21} aria-hidden="true" />
                <span>Student & Academic Management</span>
              </div>

              <div className="login-feature">
                <CalendarCheck size={21} aria-hidden="true" />
                <span>Digital Attendance System</span>
              </div>

            </div>

          </div>

          <div className="login-brand-footer">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>Authorized school personnel only</span>
          </div>

        </section>

        {/* RIGHT LOGIN PANEL */}
        <section className="login-card">

          <Link to="/" className="back-home">
            <ArrowLeft size={17} aria-hidden="true" />
            Back to School Website
          </Link>

          <div className="login-form-heading">

            <div className="login-logo">
              <GraduationCap size={34} aria-hidden="true" />
            </div>

            <h1>Welcome back!</h1>

            <p className="login-subtitle">
              Sign in to access your school dashboard.
            </p>

          </div>

          <form
            onSubmit={handleLogin}
            noValidate
            aria-busy={loading}
          >

            {/* ROLE SELECTION */}
            <fieldset
              className="login-role-fieldset"
              disabled={loading}
            >
              <legend>Select your role</legend>

              <div className="login-role-grid">

                <label
                  className={`login-role-card ${
                    role === "principal" ? "selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value="principal"
                    checked={role === "principal"}
                    onChange={() =>
                      handleRoleChange("principal")
                    }
                  />

                  <ShieldCheck size={25} aria-hidden="true" />

                  <strong>Principal</strong>

                  <small>Administrative portal</small>

                  {role === "principal" && (
                    <CheckCircle
                      size={16}
                      className="login-role-check"
                      aria-hidden="true"
                    />
                  )}

                </label>

                <label
                  className={`login-role-card ${
                    role === "staff" ? "selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value="staff"
                    checked={role === "staff"}
                    onChange={() =>
                      handleRoleChange("staff")
                    }
                  />

                  <Users size={25} aria-hidden="true" />

                  <strong>Staff</strong>

                  <small>Staff portal</small>

                  {role === "staff" && (
                    <CheckCircle
                      size={16}
                      className="login-role-check"
                      aria-hidden="true"
                    />
                  )}

                </label>

              </div>
            </fieldset>

            {/* USERNAME */}
            <div className="login-field">

              <label htmlFor="login-username">
                Username
              </label>

              <div className="login-input">

                <User size={19} aria-hidden="true" />

                <input
                  ref={usernameRef}
                  id="login-username"
                  name="username"
                  type="text"
                  placeholder="Enter your username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError("");
                  }}
                  disabled={loading}
                  required
                />

              </div>
            </div>

            {/* PASSWORD */}
            <div className="login-field">

              <label htmlFor="login-password">
                Password
              </label>

              <div className="login-input">

                <Lock size={19} aria-hidden="true" />

                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  disabled={loading}
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() =>
                    setShowPassword((previous) => !previous)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  disabled={loading}
                >
                  {showPassword ? (
                    <EyeOff size={19} aria-hidden="true" />
                  ) : (
                    <Eye size={19} aria-hidden="true" />
                  )}
                </button>

              </div>
            </div>

            {/* ROLE-BASED PASSWORD ASSISTANCE */}
            {/* ROLE-BASED PASSWORD ASSISTANCE */}

            <div className="login-help">

              {role === "principal" ? (

                <button
                  type="button"
                  className="login-forgot-password"
                  onClick={() => navigate("/forgot-password")}
                  disabled={loading}
                >
                  Forgot password?
                </button>

              ) : (

                <p className="login-help-text">
                  Contact your Principal for password assistance.
                </p>

              )}

            </div>


            {/* ERROR MESSAGE */}
            {error && (
              <div className="login-error" role="alert">
                <AlertCircle size={19} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* SUBMIT BUTTON */}
            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <LoaderCircle
                    size={20}
                    className="login-spinner"
                    aria-hidden="true"
                  />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in to Dashboard
                  <ArrowRight size={19} aria-hidden="true" />
                </>
              )}
            </button>

          </form>

          

          <footer className="login-footer">
            © {new Date().getFullYear()} AP Model School.
            All rights reserved.
          </footer>

        </section>

      </div>

    </main>
  );
}

export default Login;
