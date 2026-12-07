import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
} from "react";

import { Link } from "react-router-dom";

import {
  GraduationCap,
  ShieldCheck,
  Mail,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import {
  requestPasswordOTP,
  verifyPasswordOTP,
  resetPrincipalPassword,
} from "../services/passwordService";

import {
  getPasswordRequirements,
  isStrongPassword,
} from "../utils/passwordValidation";

import "./ForgotPassword.css";

type RecoveryStep =
  | "email"
  | "otp"
  | "password"
  | "success";

function ForgotPassword() {
  const [step, setStep] =
    useState<RecoveryStep>("email");

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [otpDeadline, setOtpDeadline] = useState(0);
  const [resendDeadline, setResendDeadline] =
    useState(0);

  const [now, setNow] = useState(Date.now());

  const submitting = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const otpTimer = Math.max(
    0,
    Math.ceil((otpDeadline - now) / 1000)
  );

  const resendTimer = Math.max(
    0,
    Math.ceil((resendDeadline - now) / 1000)
  );

  const requirements =
    getPasswordRequirements(password);

  // Update countdown every second
  useEffect(() => {
    if (step !== "otp") return;

    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, [step]);

  // Move keyboard focus when the stage changes
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return `${minutes}:${String(remaining)
      .padStart(2, "0")}`;
  };

  // Common request handler
  const runRequest = async (
    action: () => Promise<void>
  ) => {
    if (submitting.current) return;

    submitting.current = true;
    setLoading(true);
    setError("");
    setMessage("");

    try {
      await action();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to complete the request."
      );
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  // Stage 1: Request OTP
  const sendOTP = async (
    e?: FormEvent<HTMLFormElement>
  ) => {
    e?.preventDefault();

    const normalizedEmail =
      email.trim().toLowerCase();

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/
        .test(normalizedEmail)
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    await runRequest(async () => {
      const data =
        await requestPasswordOTP(normalizedEmail);

      const currentTime = Date.now();

      setEmail(normalizedEmail);
      setOtp("");
      setResetToken("");
      setNow(currentTime);

      setOtpDeadline(currentTime + 300000);
      setResendDeadline(currentTime + 60000);

      setMessage(data.message);
      setStep("otp");
    });
  };

  // Stage 2: Verify OTP
  const handleVerifyOTP = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the six-digit verification code.");
      return;
    }

    if (Date.now() >= otpDeadline) {
      setError("OTP expired. Request a new code.");
      return;
    }

    await runRequest(async () => {
      const data = await verifyPasswordOTP(
        email,
        otp
      );

      if (!data.resetToken) {
        throw new Error(
          "Reset token was not received."
        );
      }

      setResetToken(data.resetToken);
      setOtp("");
      setStep("password");
    });
  };

  // Stage 3: Reset password
  const handleResetPassword = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (!isStrongPassword(password)) {
      setError("Please satisfy all password requirements.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!resetToken) {
      setError("Recovery session expired. Start again.");
      return;
    }

    await runRequest(async () => {
      await resetPrincipalPassword(
        email,
        resetToken,
        password,
        confirmPassword
      );

      // Clear sensitive recovery information
      setPassword("");
      setConfirmPassword("");
      setResetToken("");
      setOtp("");
      setShowPassword(false);
      setShowConfirmPassword(false);

      // Clear existing browser session
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");

      setStep("success");
    });
  };

  const restartRecovery = () => {
    if (submitting.current) return;

    setStep("email");
    setOtp("");
    setResetToken("");
    setPassword("");
    setConfirmPassword("");
    setError("");
    setMessage("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setOtpDeadline(0);
    setResendDeadline(0);
  };

  const currentStep =
    step === "email"
      ? 1
      : step === "otp"
        ? 2
        : 3;

  return (
    <main className="recovery-page">

      <div className="recovery-layout">

        {/* BRANDING PANEL */}
        <aside className="recovery-brand">

          <div className="recovery-brand-header">
            <div className="recovery-brand-logo">
              <GraduationCap size={36} />
            </div>

            <div>
              <h2>AP MODEL SCHOOL</h2>
              <p>School Management System</p>
            </div>
          </div>

          <div className="recovery-brand-content">
            <span className="recovery-tag">
              SECURE PRINCIPAL PORTAL
            </span>

            <h2>
              Protect your account.
              <span> Secure your school.</span>
            </h2>

            <p>
              Recover access to your Principal
              dashboard through secure email
              verification.
            </p>

            <div className="recovery-feature">
              <ShieldCheck size={23} />
              <span>Principal-only recovery</span>
            </div>

            <div className="recovery-feature">
              <Mail size={23} />
              <span>Email-based verification</span>
            </div>

            <div className="recovery-feature">
              <Lock size={23} />
              <span>Secure password protection</span>
            </div>
          </div>

          <div className="recovery-brand-footer">
            <ShieldCheck size={18} />
            Authorized school personnel only
          </div>

        </aside>

        {/* RECOVERY FORM PANEL */}
        <section className="recovery-card">

          <Link to="/login" className="recovery-back">
            <ArrowLeft size={17} />
            Back to login
          </Link>

          {step !== "success" && (
            <ol
              className="recovery-progress"
              aria-label="Recovery progress"
            >
              {["Email", "Verify OTP", "Password"]
                .map((label, index) => (
                  <li
                    key={label}
                    aria-current={
                      currentStep === index + 1
                        ? "step"
                        : undefined
                    }
                    className={
                      currentStep >= index + 1
                        ? "active"
                        : ""
                    }
                  >
                    <span>
                      {currentStep > index + 1
                        ? <CheckCircle size={18} />
                        : index + 1}
                    </span>
                    <small>{label}</small>
                  </li>
                ))}
            </ol>
          )}

          {/* STAGE 1 */}
          {step === "email" && (
            <>
              <div className="recovery-heading">
                <div className="recovery-icon">
                  <Lock size={30} />
                </div>

                <h1 ref={headingRef} tabIndex={-1}>
                  Forgot password?
                </h1>

                <p>
                  Enter your registered Principal
                  email address to receive a
                  verification code.
                </p>
              </div>

              <form
                onSubmit={sendOTP}
                aria-busy={loading}
              >
                <div className="recovery-field">
                  <label htmlFor="recovery-email">
                    Email address
                  </label>

                  <div className="recovery-input">
                    <Mail size={19} />

                    <input
                      id="recovery-email"
                      type="email"
                      placeholder="Enter registered email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError("");
                      }}
                      disabled={loading}
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div
                    className="recovery-error"
                    role="alert"
                  >
                    <AlertCircle size={19} />
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="recovery-submit"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <LoaderCircle
                        className="recovery-spinner"
                        size={20}
                      />
                      Sending...
                    </>
                  ) : (
                    <>
                      Send verification code
                      <ArrowRight size={19} />
                    </>
                  )}
                </button>
              </form>

              <div className="recovery-note">
                <ShieldCheck size={19} />
                Password recovery is available only
                for the Principal. Staff must contact
                their Principal for assistance.
              </div>
            </>
          )}

          {/* STAGE 2 */}
          {step === "otp" && (
            <>
              <div className="recovery-heading">
                <div className="recovery-icon">
                  <Mail size={30} />
                </div>

                <h1 ref={headingRef} tabIndex={-1}>
                  Verify your email
                </h1>

                <p>
                  Enter the six-digit verification
                  code if you received one at:
                </p>

                <strong className="recovery-email">
                  {email}
                </strong>
              </div>

              {message && (
                <div
                  className="recovery-info"
                  role="status"
                >
                  {message}
                </div>
              )}

              <form
                onSubmit={handleVerifyOTP}
                aria-busy={loading}
              >
                <div className="recovery-field">
                  <label htmlFor="recovery-otp">
                    Verification code
                  </label>

                  <input
                    id="recovery-otp"
                    className="recovery-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => {
                      setOtp(
                        e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 6)
                      );
                      setError("");
                    }}
                    disabled={loading}
                    required
                  />
                </div>

                <div className="recovery-timer">
                  {otpTimer > 0
                    ? `Code expires in ${formatTime(otpTimer)}`
                    : "Code expired. Request a new OTP."}
                </div>

                {error && (
                  <div
                    className="recovery-error"
                    role="alert"
                  >
                    <AlertCircle size={19} />
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="recovery-submit"
                  disabled={
                    loading ||
                    otp.length !== 6 ||
                    otpTimer === 0
                  }
                >
                  {loading ? (
                    <>
                      <LoaderCircle
                        className="recovery-spinner"
                        size={20}
                      />
                      Processing...
                    </>
                  ) : (
                    <>
                      Verify OTP
                      <ArrowRight size={19} />
                    </>
                  )}
                </button>
              </form>

              <div className="recovery-resend">
                <p>Didn't receive the code?</p>

                <button
                  type="button"
                  className="recovery-text-button"
                  onClick={() => sendOTP()}
                  disabled={loading || resendTimer > 0}
                >
                  <RefreshCw size={16} />

                  {resendTimer > 0
                    ? `Resend in ${formatTime(resendTimer)}`
                    : "Resend verification code"}
                </button>
              </div>

              <button
                type="button"
                className="recovery-text-button"
                onClick={restartRecovery}
                disabled={loading}
              >
                Change email address
              </button>
            </>
          )}

          {/* STAGE 3 */}
          {step === "password" && (
            <>
              <div className="recovery-heading">
                <div className="recovery-icon">
                  <KeyRound size={30} />
                </div>

                <h1 ref={headingRef} tabIndex={-1}>
                  Create new password
                </h1>

                <p>
                  Choose a strong password to secure
                  your Principal account.
                </p>
              </div>

              <form
                onSubmit={handleResetPassword}
                aria-busy={loading}
              >
                <div className="recovery-field">
                  <label htmlFor="new-password">
                    New password
                  </label>

                  <div className="recovery-input">
                    <Lock size={19} />

                    <input
                      id="new-password"
                      type={showPassword
                        ? "text"
                        : "password"}
                      autoComplete="new-password"
                      placeholder="Enter new password"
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
                      className="recovery-eye"
                      aria-label={
                        showPassword
                          ? "Hide new password"
                          : "Show new password"
                      }
                      onClick={() =>
                        setShowPassword(!showPassword)
                      }
                    >
                      {showPassword
                        ? <EyeOff size={19} />
                        : <Eye size={19} />}
                    </button>
                  </div>
                </div>

                {/* PASSWORD REQUIREMENTS */}
                <div className="recovery-requirements">
                  <strong>Password requirements</strong>

                  {requirements.map((item) => (
                    <div
                      key={item.label}
                      className={
                        password && item.valid
                          ? "requirement valid"
                          : "requirement"
                      }
                    >
                      <CheckCircle size={15} />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>

                <div className="recovery-field">
                  <label htmlFor="confirm-password">
                    Confirm password
                  </label>

                  <div className="recovery-input">
                    <Lock size={19} />

                    <input
                      id="confirm-password"
                      type={showConfirmPassword
                        ? "text"
                        : "password"}
                      autoComplete="new-password"
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setError("");
                      }}
                      disabled={loading}
                      required
                    />

                    <button
                      type="button"
                      className="recovery-eye"
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      onClick={() =>
                        setShowConfirmPassword(
                          !showConfirmPassword
                        )
                      }
                    >
                      {showConfirmPassword
                        ? <EyeOff size={19} />
                        : <Eye size={19} />}
                    </button>
                  </div>

                  {confirmPassword && (
                    <small
                      className={
                        password === confirmPassword
                          ? "recovery-match"
                          : "recovery-mismatch"
                      }
                    >
                      {password === confirmPassword
                        ? "Passwords match"
                        : "Passwords do not match"}
                    </small>
                  )}
                </div>

                {error && (
                  <div
                    className="recovery-error"
                    role="alert"
                  >
                    <AlertCircle size={19} />
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="recovery-submit"
                  disabled={
                    loading ||
                    !isStrongPassword(password) ||
                    password !== confirmPassword
                  }
                >
                  {loading ? (
                    <>
                      <LoaderCircle
                        className="recovery-spinner"
                        size={20}
                      />
                      Resetting password...
                    </>
                  ) : (
                    <>
                      Reset password
                      <ArrowRight size={19} />
                    </>
                  )}
                </button>
              </form>

              <button
                type="button"
                className="recovery-text-button"
                onClick={restartRecovery}
                disabled={loading}
              >
                Restart password recovery
              </button>
            </>
          )}

          {/* STAGE 4: SUCCESS */}
          {step === "success" && (
            <div className="recovery-success">

              <div className="recovery-success-icon">
                <CheckCircle size={48} />
              </div>

              <h1 ref={headingRef} tabIndex={-1}>
                Password reset successful!
              </h1>

              <p>
                Your Principal account password
                has been updated successfully.
              </p>

              <p>
                Please sign in again using your
                new password.
              </p>

              <Link
                to="/login"
                replace
                className="recovery-submit"
              >
                Continue to login
                <ArrowRight size={19} />
              </Link>

            </div>
          )}

          <footer className="recovery-footer">
            © {new Date().getFullYear()} AP Model School.
            All rights reserved.
          </footer>

        </section>
      </div>
    </main>
  );
}

export default ForgotPassword;