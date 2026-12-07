import {
  useEffect,
  useState,
  useRef,
  type FormEvent,
  type InputHTMLAttributes,
} from "react";

import {
  Users,
  UserPlus,
  RefreshCw,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  Fingerprint,
  ShieldCheck,
  Pencil,
  Save,
  Lock,
  UserCheck,
  UserX,
  AlertTriangle,
} from "lucide-react";

import { apiRequest } from "../services/api";

import {
  getPasswordRequirements,
  isStrongPassword,
} from "../utils/passwordValidation";

import "./StaffManagement.css";
import Pagination from "./common/Pagination";

// ==========================================
// TYPES AND INTERFACES
// ==========================================

interface StaffMember {
  id: number;
  userId: number;
  employeeNumber: string;
  fullName: string;
  designation: string | null;
  username: string;
  createdAt: string | null;
  email: string | null;
  emailVerifiedAt: string | null;
  phoneNumber: string | null;
  qualification: string | null;
  specialization: string | null;
  university: string | null;
  graduationYear: number | null;
  experienceYears: number | null;
  isActive?: number | boolean;
  deactivatedAt?: string | null;
  deactivatedBy?: number | null;
  deactivationReason?: string | null;
}

interface StaffForm {
  fullName: string;
  designation: string;
  username: string;
  password: string;
  confirmPassword: string;
  email: string;
  phoneNumber: string;
  qualification: string;
  specialization: string;
  university: string;
  graduationYear: string;
  experienceYears: string;
}

interface StaffResponse {
  success: boolean;
  staff: StaffMember[];
  summary: {total:number;active:number;inactive:number;unknown:number};
  designations: string[];
  pagination: {totalRecords:number;totalPages:number;currentPage:number;pageSize:number};
}

interface CreateStaffResponse {
  success: boolean;
  message: string;
  staff: {
    id: number;
    userId: number;
    employeeNumber: string;
    fullName: string;
    username: string;
  };
}

// ==========================================
// INITIAL FORM
// ==========================================

const initialForm: StaffForm = {
  fullName: "",
  designation: "",
  username: "",
  password: "",
  confirmPassword: "",
  email: "",
  phoneNumber: "",
  qualification: "",
  specialization: "",
  university: "",
  graduationYear: "",
  experienceYears: "",
};

// ==========================================
// MAIN COMPONENT
// ==========================================

function accountStatus(member: StaffMember) {
  if (member.isActive === 1 || member.isActive === true) return "Active";
  if (member.isActive === 0 || member.isActive === false) return "Inactive";
  return "Unknown";
}

function StaffManagement() {

  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [selected, setSelected] = useState<number[]>([]);
  const [staff, setStaff] =
    useState<StaffMember[]>([]);

  const [staffLoading, setStaffLoading] =
    useState(true);

  const [formLoading, setFormLoading] =
    useState(false);

  const [showForm, setShowForm] =
    useState(false);

  const [form, setForm] =
    useState<StaffForm>(initialForm);

  const [error, setError] = useState("");

  const [listError, setListError] = useState("");

  const [success, setSuccess] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [designationFilter, setDesignationFilter] = useState("all");
  const [sortBy, setSortBy] = useState("id");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const lastRequestAt = useRef(0);
  const [summary,setSummary] = useState({total:0,active:0,inactive:0,unknown:0});
  const [designations,setDesignations] = useState<string[]>([]);
  const [totalRecords,setTotalRecords] = useState(0);
  const [pageCount,setPageCount] = useState(1);
  const currentPage = page;
  const visibleStaff = staff;

  // Trailing debounce: cancel the timer on every new keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim().toLowerCase());
      setPage(1);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [search]);

  const toggleSelected = (id: number) => setSelected(old => old.includes(id) ? old.filter(value => value !== id) : [...old, id]);
  const clearFilters = () => {
    setSearch(""); setDebouncedSearch(""); setStatusFilter("all");
    setDesignationFilter("all"); setSortBy("id"); setPage(1);
  };

  const [viewingStaff, setViewingStaff] =
    useState<StaffMember | null>(null);

  const [showPassword, setShowPassword] =
    useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const isEditing = editingStaff !== null;

  const [deactivatingStaff, setDeactivatingStaff] = useState<StaffMember | null>(null);
  const [reason, setReason] = useState("");
  const [deactivationError, setDeactivationError] = useState("");
  const [deactivationLoading, setDeactivationLoading] = useState(false);
  const deactivationRef = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const activeCount = summary.active;
  const inactiveCount = summary.inactive;
  const unknownCount = summary.unknown;
  const submittingRef = useRef(false);
  const formHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (showForm) formHeadingRef.current?.focus();
  }, [showForm, editingStaff]);

  // ==========================================
  // PASSWORD VALIDATION
  // ==========================================

  const passwordRequirements =
    getPasswordRequirements(form.password);

  const strongPassword =
    isStrongPassword(form.password);

  const passwordsMatch =
    form.password !== "" &&
    form.password === form.confirmPassword;

  const validRequirements =
    passwordRequirements.filter(
      requirement => requirement.valid
    ).length;

  const passwordStrength =
    passwordRequirements.length > 0
      ? Math.round(
          (validRequirements /
            passwordRequirements.length) * 100
        )
      : 0;

  // ==========================================
  // FETCH STAFF ACCOUNTS
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    setStaffLoading(true);
    setSelected([]);
    setListError("");
    const fetchStaff = async () => {
      lastRequestAt.current = Date.now();
      try {
        const params = new URLSearchParams({page:String(page),limit:String(pageSize),search:debouncedSearch,status:statusFilter,designation:designationFilter,sort:sortBy});
        const data = await apiRequest<StaffResponse>(`/principal/staff/paginated?${params}`, {signal:controller.signal});
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1,data.pagination.totalPages);
        if (page > lastPage) { setPage(lastPage); return; }
        setStaff(data.staff); setSummary(data.summary); setDesignations(data.designations);
        setTotalRecords(data.pagination.totalRecords); setPageCount(lastPage);
      } catch(err) {
        if (!controller.signal.aborted) { setStaff([]); setListError(err instanceof Error ? err.message : "Unable to retrieve staff accounts."); }
      } finally { if (!controller.signal.aborted) setStaffLoading(false); }
    };
    const timer = window.setTimeout(() => void fetchStaff(),Math.max(0,1000-(Date.now()-lastRequestAt.current)));
    return () => {window.clearTimeout(timer); controller.abort();};
  }, [refreshKey,page,pageSize,debouncedSearch,statusFilter,designationFilter,sortBy]);

  // ==========================================
  // REFRESH STAFF
  // ==========================================

  const refreshStaff = () => {

    setViewingStaff(null);

    setRefreshKey(previous => previous + 1);

  };

  // ==========================================
  // RESET FORM
  // ==========================================

  const resetForm = () => {

    setEditingStaff(null);
    setForm(initialForm);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setError("");

  };

  const closeForm = () => {

    setShowForm(false);
    resetForm();

  };

  const openForm = () => {

    resetForm();
    setSuccess("");
    setViewingStaff(null);
    setShowForm(true);

  };

  // ==========================================
  // CREATE STAFF ACCOUNT
  // ==========================================

  useEffect(() => {
    const dialog = dialogRef.current;
    if (deactivatingStaff && dialog && !dialog.open) dialog.showModal();
    if (!deactivatingStaff && dialog?.open) dialog.close();
  }, [deactivatingStaff]);

  const closeDeactivation = () => {
    if (deactivationRef.current) return;
    dialogRef.current?.close();
    setDeactivatingStaff(null);
    setReason("");
    setDeactivationError("");
    triggerRef.current?.focus();
  };

  const handleDeactivate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!deactivatingStaff || deactivationRef.current || submittingRef.current) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 5 || cleanReason.length > 500) {
      setDeactivationError("Enter a reason between 5 and 500 characters.");
      return;
    }
    const member = deactivatingStaff;
    deactivationRef.current = true;
    setDeactivationLoading(true);
    setDeactivationError("");
    try {
      const data = await apiRequest<{success: boolean; message: string}>(
        `/principal/staff/${member.id}/deactivate`,
        { method: "PATCH", body: JSON.stringify({ reason: cleanReason }) }
      );
      if (!data.success) throw new Error(data.message || "Unable to deactivate staff account.");
      setStaff(previous => previous.map(item => item.id === member.id
        ? {...item, isActive: false, deactivationReason: cleanReason} : item));
      setSuccess(`${data.message} Employee ID: ${member.employeeNumber}`);
      deactivationRef.current = false;
      closeDeactivation();
      refreshStaff();
    } catch (err) {
      setDeactivationError(err instanceof Error ? err.message : "Unable to deactivate staff account.");
    } finally {
      deactivationRef.current = false;
      setDeactivationLoading(false);
    }
  };

  const [restoringStaff, setRestoringStaff] = useState<StaffMember | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [restoreError, setRestoreError] = useState("");
  const restoreRef = useRef(false);
  const restoreDialogRef = useRef<HTMLDialogElement>(null);
  const restoreTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = restoreDialogRef.current;
    if (restoringStaff && dialog && !dialog.open) dialog.showModal();
    if (!restoringStaff && dialog?.open) dialog.close();
  }, [restoringStaff]);

  const closeRestore = () => {
    if (restoreRef.current) return;
    restoreDialogRef.current?.close();
    setRestoringStaff(null);
    setRestoreError("");
    restoreTriggerRef.current?.focus();
  };

  const handleRestore = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!restoringStaff || restoreRef.current || deactivationRef.current || submittingRef.current) return;
    const member = restoringStaff;
    restoreRef.current = true;
    setRestoreLoading(true);
    setRestoreError("");
    try {
      const data = await apiRequest<{success: boolean; message: string; staff: StaffMember}>(
        `/principal/staff/${member.id}/restore`, { method: "PATCH" }
      );
      if (!data.success) throw new Error(data.message || "Unable to restore staff account.");
      setStaff(previous => previous.map(item => item.id === member.id
        ? {...item, ...data.staff, isActive: true, deactivatedAt: null, deactivatedBy: null, deactivationReason: null} : item));
      setSuccess(`${data.message} Employee ID: ${member.employeeNumber}`);
      restoreRef.current = false;
      closeRestore();
      refreshStaff();
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : "Unable to restore staff account.");
    } finally {
      restoreRef.current = false;
      setRestoreLoading(false);
    }
  };

  const openEditForm = (member: StaffMember) => {
    resetForm();
    setSuccess("");
    setViewingStaff(null);
    setEditingStaff(member);
    setForm({
      ...initialForm,
      fullName: member.fullName,
      designation: member.designation ?? "",
      username: member.username,
      email: member.email ?? "",
      phoneNumber: member.phoneNumber ?? "",
      qualification: member.qualification ?? "",
      specialization: member.specialization ?? "",
      university: member.university ?? "",
      graduationYear: String(member.graduationYear ?? ""),
      experienceYears: String(member.experienceYears ?? ""),
    });
    setShowForm(true);
  };

  const handleSaveStaff = async (
    event: FormEvent<HTMLFormElement>
  ) => {

    event.preventDefault();

    if (submittingRef.current) return;

    setError("");
    setSuccess("");

    if (!isEditing && !strongPassword) {

      setError(
        "Password must satisfy all security requirements."
      );

      return;

    }

    if (!isEditing && !passwordsMatch) {

      setError("Passwords do not match.");

      return;

    }

    if (
      !/^(?:\+91)?[6-9]\d{9}$/.test(
        form.phoneNumber.trim()
      )
    ) {

      setError(
        "Enter a valid Indian mobile number."
      );

      return;

    }

    try {

      submittingRef.current = true;
      setFormLoading(true);

      // Employee ID is generated by the backend.
      // Confirm password is only used by the frontend.

      const payload = {

        fullName: form.fullName.trim(),

        designation: form.designation.trim(),

        email: form.email.trim().toLowerCase(),

        phoneNumber: form.phoneNumber.trim(),

        qualification: form.qualification.trim(),

        specialization:
          form.specialization.trim() || null,

        university:
          form.university.trim() || null,

        graduationYear:
          form.graduationYear === ""
            ? null
            : Number(form.graduationYear),

        experienceYears:
          form.experienceYears === ""
            ? null
            : Number(form.experienceYears),

      };

      if (editingStaff) {
        const data = await apiRequest<{
          success: boolean;
          message: string;
          staff: StaffMember;
        }>(`/principal/staff/${editingStaff.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setSuccess(`${data.message} Employee ID: ${data.staff.employeeNumber}`);
      } else {
        const data = await apiRequest<CreateStaffResponse>("/principal/staff", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            username: form.username.trim(),
            password: form.password,
          }),
        });
        setSuccess(`Staff account created successfully. Employee ID: ${data.staff.employeeNumber}`);
      }

      resetForm();
      setShowForm(false);
      refreshStaff();

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : isEditing ? "Unable to update staff information." : "Unable to create staff account."
      );

    } finally {

      submittingRef.current = false;
      setFormLoading(false);

    }

  };

  // ==========================================
  // REUSABLE INPUT FIELD
  // ==========================================

  const field = (
    name: keyof StaffForm,
    label: string,
    placeholder: string,
    options: InputHTMLAttributes<HTMLInputElement> = {}
  ) => (

    <div className="stm-field">

      <label htmlFor={`stm-${name}`}>
        {label}
        {options.required && (
          <span className="stm-required"> *</span>
        )}
      </label>

      <input
        id={`stm-${name}`}
        type="text"
        placeholder={placeholder}
        {...options}
        value={form[name]}
        disabled={formLoading}
        onChange={event =>
          setForm(previous => ({
            ...previous,
            [name]: event.target.value,
          }))
        }
      />

    </div>

  );

  // ==========================================
  // PASSWORD INPUT FIELD
  // ==========================================

  const passwordField = (
    name: "password" | "confirmPassword",
    label: string,
    visible: boolean,
    toggleVisibility: () => void
  ) => (

    <div className="stm-field">

      <label htmlFor={`stm-${name}`}>
        {label}
        <span className="stm-required"> *</span>
      </label>

      <div className="stm-password-input">

        <input
          id={`stm-${name}`}
          type={visible ? "text" : "password"}
          placeholder={
            name === "password"
              ? "Enter strong password"
              : "Confirm password"
          }
          value={form[name]}
          required
          autoComplete="new-password"
          disabled={formLoading}
          aria-describedby={
            name === "password"
              ? "stm-password-requirements"
              : "stm-password-match"
          }
          onChange={event =>
            setForm(previous => ({
              ...previous,
              [name]: event.target.value,
            }))
          }
        />

        <button
          type="button"
          className="stm-password-toggle"
          onClick={toggleVisibility}
          disabled={formLoading}
          aria-label={
            `${visible ? "Hide" : "Show"} ${label}`
          }
          aria-pressed={visible}
        >
          {visible
            ? <EyeOff size={19} />
            : <Eye size={19} />}
        </button>

      </div>

    </div>

  );

  // ==========================================
  // USER INTERFACE
  // ==========================================

  const memberActions = (member: StaffMember) => (
                      <div className="stm-row-actions">
                      <button
                        type="button"
                        className="stm-btn stm-btn-secondary stm-view-btn"
                        disabled={formLoading}
                        onClick={() => {
                          closeForm();
                          setViewingStaff(member);
                        }}
                        aria-label={`View ${member.fullName}`}
                      >
                        <Eye size={16} />
                        View
                      </button>
                      <button
                        type="button"
                        className="stm-btn stm-btn-secondary stm-view-btn"
                        disabled={formLoading}
                        onClick={() => openEditForm(member)}
                        aria-label={`Edit ${member.fullName}`}
                      >
                        <Pencil size={16} /> Edit
                      </button>
                      {accountStatus(member) === "Active" && (
                        <button type="button" className="stm-btn stm-btn-danger-outline stm-view-btn"
                          disabled={formLoading || deactivationLoading || staffLoading || !!listError}
                          aria-label={`Deactivate ${member.fullName}`}
                          onClick={event => {
                            triggerRef.current = event.currentTarget;
                            setReason(""); setDeactivationError(""); setSuccess("");
                            setDeactivatingStaff(member);
                          }}>
                          <UserX size={16} /> Deactivate
                        </button>
                      )}
                      {accountStatus(member) === "Inactive" && (
                        <button type="button" className="stm-btn stm-btn-restore-outline stm-view-btn"
                          disabled={formLoading || deactivationLoading || restoreLoading || staffLoading || !!listError}
                          aria-label={`Restore ${member.fullName}`}
                          onClick={event => {
                            restoreTriggerRef.current = event.currentTarget;
                            setRestoreError(""); setSuccess(""); setRestoringStaff(member);
                          }}>
                          <UserCheck size={16} /> Restore
                        </button>
                      )}
                      </div>
  );

  return (

    <section className="stm-container">

      {/* STAFF SUMMARY */}

      <div className="stm-summary-grid">
        {[
          { label: "Total Registered Staff", count: summary.total, Icon: Users, tone: "total" },
          { label: "Active Staff", count: activeCount, Icon: UserCheck, tone: "active" },
          { label: "Inactive Staff", count: inactiveCount, Icon: UserX, tone: "inactive" },
        ].map(({label, count, Icon, tone}) => (
          <div className={`stm-summary stm-summary-${tone}`} key={tone}>
            <div className="stm-summary-icon"><Icon size={30} /></div>
            <div><p>{label}</p><h2>{staffLoading ? "..." : listError ? "—" : count}</h2></div>
          </div>
        ))}
      </div>
      {!staffLoading && !listError && unknownCount > 0 && (
        <div className="stm-alert stm-error" role="alert">
          Account status unavailable for {unknownCount} staff account(s). Check the staff API response.
        </div>
      )}

      {/* TOOLBAR */}

      <div className="stm-toolbar">

        <div>
          <small className="stm-eyebrow">ADMINISTRATION / PEOPLE</small><h2>Staff Directory</h2>

          <p>
            Create and manage school staff accounts.
          </p>
        </div>

        <div className="stm-actions">

          <button
            type="button"
            className="stm-btn stm-btn-secondary"
            onClick={refreshStaff}
            disabled={staffLoading || formLoading}
          >
            <RefreshCw size={17} />

            {staffLoading
              ? "Refreshing..."
              : "Refresh"}
          </button>

          <button
            type="button"
            className="stm-btn stm-btn-primary"
            disabled={formLoading}
            onClick={showForm ? closeForm : openForm}
          >

            {showForm
              ? <X size={18} />
              : <UserPlus size={18} />}

            {showForm
              ? "Close Form"
              : "Create Staff Account"}

          </button>

        </div>

      </div>

      {/* ALERT MESSAGES */}

      {error && (
        <div className="stm-alert stm-error" role="alert">
          {error}
        </div>
      )}

      {listError && (
        <div className="stm-alert stm-error" role="alert">
          {listError}
        </div>
      )}

      {success && (
        <div
          className="stm-alert stm-success"
          role="status"
        >
          <CheckCircle2 size={20} />
          {success}
        </div>
      )}

      {/* CREATE STAFF FORM */}

      {showForm && (

        <div className="stm-card">

          <div className="stm-card-heading">

            <div>
              <h3 ref={formHeadingRef} tabIndex={-1}>{isEditing ? "Edit Staff Information" : "Create New Staff Account"}</h3>

              <p>
                {isEditing ? "Update personal and educational information." : "Register a staff member and assign login credentials."}
              </p>
            </div>

            <button
              type="button"
              className="stm-icon-btn"
              onClick={closeForm}
              disabled={formLoading}
              aria-label="Close staff form"
            >
              <X size={21} />
            </button>

          </div>

          {/* AUTOMATIC EMPLOYEE ID */}

          <div className="stm-auto-id">

            <Fingerprint size={32} />

            <div>
              <small>Employee ID</small>

              <h4>{editingStaff?.employeeNumber ?? "Automatically Generated"}</h4>

              <p>
                {isEditing ? "Employee ID cannot be changed." : "A unique employee ID will be assigned after successful registration."}
              </p>
            </div>

            <span className="stm-auto-badge">
              {isEditing ? "LOCKED" : "AUTO"}
            </span>

          </div>

          <form onSubmit={handleSaveStaff}>

            {/* PERSONAL INFORMATION */}

            <h3 className="stm-section-title">
              Personal Information
            </h3>

            <div className="stm-grid">

              {field(
                "fullName",
                "Full Name",
                "Enter full name",
                { required: true, maxLength: 150 }
              )}

              {field(
                "designation",
                "Designation",
                "Example: Mathematics Teacher",
                { required: true, maxLength: 100 }
              )}

              {field(
                "email",
                "Email Address",
                "teacher@example.com",
                {
                  type: "email",
                  required: true,
                  maxLength: 255,
                }
              )}

              {field(
                "phoneNumber",
                "Phone Number",
                "Enter Indian mobile number",
                {
                  type: "tel",
                  required: true,
                  maxLength: 20,
                }
              )}

            </div>

            {/* EDUCATIONAL INFORMATION */}

            <h3 className="stm-section-title">
              Educational Qualifications
            </h3>

            <div className="stm-grid">

              {field(
                "qualification",
                "Qualification",
                "Example: B.Ed., M.Sc.",
                { required: true, maxLength: 100 }
              )}

              {field(
                "specialization",
                "Specialization",
                "Example: Mathematics",
                { maxLength: 100 }
              )}

              {field(
                "university",
                "University / College",
                "Enter university or college",
                { maxLength: 200 }
              )}

              {field(
                "graduationYear",
                "Graduation Year",
                "Example: 2024",
                {
                  type: "number",
                  min: 1950,
                  max: new Date().getFullYear(),
                  step: 1,
                }
              )}

              {field(
                "experienceYears",
                "Experience (Years)",
                "Example: 2",
                {
                  type: "number",
                  min: 0,
                  max: 60,
                  step: 1,
                }
              )}

            </div>

            {editingStaff ? (
              <div className="stm-locked-account">
                <Lock size={20} />
                <div>
                  <strong>Username: {editingStaff.username}</strong>
                  <p>Login credentials remain unchanged.</p>
                </div>
              </div>
            ) : (
              <>
            {/* LOGIN CREDENTIALS */}

            <h3 className="stm-section-title">
              Login Credentials
            </h3>

            <div className="stm-security-note">

              <ShieldCheck size={22} />

              <p>
                Staff credentials are assigned by
                the Principal. Staff members cannot
                reset their own passwords.
              </p>

            </div>

            <div className="stm-grid">

              {field(
                "username",
                "Username",
                "Create login username",
                {
                  required: true,
                  maxLength: 100,
                  autoComplete: "off",
                }
              )}

              <div />

              {passwordField(
                "password",
                "Password",
                showPassword,
                () => setShowPassword(value => !value)
              )}

              {passwordField(
                "confirmPassword",
                "Confirm Password",
                showConfirmPassword,
                () =>
                  setShowConfirmPassword(value => !value)
              )}

            </div>

            {/* PASSWORD MATCH STATUS */}

            <div
              id="stm-password-match"
              aria-live="polite"
            >

              {form.confirmPassword && (

                <p
                  className={
                    passwordsMatch
                      ? "stm-valid-text"
                      : "stm-invalid-text"
                  }
                >

                  {passwordsMatch
                    ? "✓ Passwords match"
                    : "Passwords do not match"}

                </p>

              )}

            </div>

            {/* PASSWORD REQUIREMENTS */}

            <div
              className="stm-password-rules"
              id="stm-password-requirements"
            >

              <div className="stm-strength-heading">

                <strong>Password Requirements</strong>

                <span>
                  {validRequirements}/
                  {passwordRequirements.length} met
                </span>

              </div>

              <progress
                className="stm-progress"
                value={passwordStrength}
                max={100}
                aria-label="Password requirements satisfied"
              />

              <div className="stm-rule-grid">

                {passwordRequirements.map(rule => (

                  <div
                    key={rule.label}
                    className={
                      `stm-rule ${
                        rule.valid ? "stm-rule-valid" : ""
                      }`
                    }
                  >

                    {rule.valid
                      ? <CheckCircle2 size={17} />
                      : <Circle size={17} />}

                    <span>{rule.label}</span>

                  </div>

                ))}

              </div>

            </div>

              </>
            )}

            {/* FORM ACTIONS */}

            <div className="stm-form-actions">

              <button
                type="button"
                className="stm-btn stm-btn-secondary"
                onClick={closeForm}
                disabled={formLoading}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="stm-btn stm-btn-primary"
                disabled={
                  formLoading ||
                  (!isEditing && (!strongPassword || !passwordsMatch))
                }
              >

                {isEditing ? <Save size={18} /> : <UserPlus size={18} />}

                {isEditing
                  ? (formLoading ? "Saving Changes..." : "Save Changes")
                  : (formLoading ? "Creating Account..." : "Create Account")}

              </button>

            </div>

          </form>

        </div>

      )}

      {/* STAFF PROFILE */}

      {viewingStaff && (

        <div className="stm-card">

          <div className="stm-card-heading">

            <div>

              <h3>{viewingStaff.fullName}</h3>

              <p>
                {viewingStaff.employeeNumber}
                {" — Staff Profile"}
              </p>

            </div>

            <button
              type="button"
              className="stm-icon-btn"
              onClick={() => setViewingStaff(null)}
              aria-label="Close staff profile"
            >
              <X size={21} />
            </button>

          </div>

          <div className="stm-grid">

            {[
              ["Account Status", accountStatus(viewingStaff)],
              ...(accountStatus(viewingStaff) === "Inactive" ? [
                ["Deactivated At", viewingStaff.deactivatedAt ? new Date(viewingStaff.deactivatedAt).toLocaleString("en-IN") : "—"],
                ["Deactivation Reason", viewingStaff.deactivationReason],
                ["Deactivated By (User ID)", viewingStaff.deactivatedBy],
              ] : []),
              ["Designation", viewingStaff.designation],
              ["Username", viewingStaff.username],
              ["Email", viewingStaff.email],
              ["Phone Number", viewingStaff.phoneNumber],
              ["Qualification", viewingStaff.qualification],
              ["Specialization", viewingStaff.specialization],
              ["University / College", viewingStaff.university],
              ["Graduation Year", viewingStaff.graduationYear],
              ["Experience (Years)", viewingStaff.experienceYears],
              [
                "Email Verification",
                viewingStaff.emailVerifiedAt
                  ? "Verified"
                  : "Not verified",
              ],
            ].map(([label, value]) => (

              <div
                className="stm-profile-field"
                key={label}
              >
                <span>{label}</span>
                <p>{value ?? "—"}</p>
              </div>

            ))}

          </div>

        </div>

      )}

      {/* STAFF DIRECTORY TABLE */}

      <div className="stm-card stm-table-card">

        <div className="stm-card-heading">

          <h3>Registered Staff</h3>

          <span className="stm-count">
            {summary.total} Accounts
          </span>

        </div>

        <div className="stm-search-controls">
          <div className="stm-field stm-search-field">
            <label htmlFor="stm-search">Search staff</label>
            <input id="stm-search" type="search" value={search} maxLength={150}
              placeholder="Name, employee ID, email or phone" onChange={event => setSearch(event.target.value)} />
          </div>
          <div className="stm-field"><label htmlFor="stm-status-filter">Status</label>
            <select id="stm-status-filter" value={statusFilter} onChange={event => {setStatusFilter(event.target.value); setPage(1);}}>
              <option value="all">All statuses</option><option>Active</option><option>Inactive</option><option>Unknown</option>
            </select></div>
          <div className="stm-field"><label htmlFor="stm-designation-filter">Designation</label>
            <select id="stm-designation-filter" value={designationFilter} onChange={event => {setDesignationFilter(event.target.value); setPage(1);}}>
              <option value="all">All designations</option>{designations.map(value => <option key={value}>{value}</option>)}
            </select></div>
          <div className="stm-field"><label htmlFor="stm-sort">Sort by</label>
            <select id="stm-sort" value={sortBy} onChange={event => {setSortBy(event.target.value); setPage(1);}}>
              <option value="id">Employee ID</option><option value="name">Name A–Z</option><option value="date">Newest first</option>
            </select></div>
          <button type="button" className="stm-btn stm-btn-secondary" onClick={clearFilters}>Clear filters</button>
        </div>
        <div className="stm-view-toolbar">
          <div className="stm-selection"><label><input type="checkbox" checked={visibleStaff.length > 0 && visibleStaff.every(member => selected.includes(member.id))} disabled={staffLoading || !!listError || visibleStaff.length === 0} onChange={event => setSelected(event.target.checked ? visibleStaff.map(member => member.id) : [])}/> Select page</label><span>{selected.length} selected</span>{selected.length > 0 && <button type="button" className="stm-btn stm-btn-secondary" onClick={() => setSelected([])}>Clear selection</button>}</div>
          <div className="stm-view-switch" aria-label="Directory view"><button type="button" aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")}>Table</button><button type="button" aria-pressed={viewMode === "cards"} onClick={() => setViewMode("cards")}>Cards</button></div>
        </div>
        <p className="stm-search-info" role="status">{search.trim().toLowerCase() !== debouncedSearch ? "Waiting for typing to finish…" : `${totalRecords} matching records`}</p>
        {staffLoading ? (

          <div className="stm-empty" role="status">
            <span>Loading staff accounts...</span><div className="stm-skeleton" aria-hidden="true">{[1,2,3].map(n => <div key={n}/>)}</div>
          </div>

        ) : listError && staff.length === 0 ? (

          <div className="stm-empty">
            <h3>Unable to display staff accounts</h3>
            <p>Click Refresh to try again.</p>
          </div>

        ) : totalRecords === 0 ? (

          <div className="stm-empty">

            <Users size={40} />

            <h3>{summary.total ? "No matching staff found" : "No Staff Accounts Found"}</h3>

            <p>
              {summary.total ? "Try changing your search or filters." : "Create your first staff account."}
            </p>

          </div>

        ) : (

          <div className={`stm-directory stm-view-${viewMode}`}>
          <div className="stm-mobile-cards">{visibleStaff.map(member => <article className="stm-person-card" key={member.id}>
            <div className="stm-person-heading"><div className="stm-avatar" aria-hidden="true">{member.fullName.trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase()}</div><div><h3>{member.fullName}</h3><p>{member.employeeNumber} · {member.designation || "No designation"}</p></div><input type="checkbox" aria-label={`Select ${member.fullName}`} checked={selected.includes(member.id)} onChange={() => toggleSelected(member.id)}/></div>
            <span className={`stm-status stm-status-${accountStatus(member).toLowerCase()}`}>{accountStatus(member)}</span>
            <dl><dt>Username</dt><dd>{member.username}</dd><dt>Phone</dt><dd>{member.phoneNumber || "—"}</dd><dt>Qualification</dt><dd>{member.qualification || "—"}</dd><dt>Created</dt><dd>{member.createdAt ? new Date(member.createdAt).toLocaleDateString("en-IN") : "—"}</dd></dl>
            {memberActions(member)}
          </article>)}</div>
          <div
            className="stm-table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Registered staff directory"
          >

            <table className="stm-table">

              <thead>
                <tr>
                  <th scope="col">Select</th><th scope="col">Employee ID</th>
                  <th scope="col">Full Name</th>
                  <th scope="col">Designation</th>
                  <th scope="col">Username</th>
                  <th scope="col">Phone Number</th>
                  <th scope="col">Qualification</th>
                  <th scope="col">Created Date</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>

              <tbody>

                {visibleStaff.map(member => (

                  <tr key={member.id} className={selected.includes(member.id) ? "stm-selected-row" : ""}><td><input type="checkbox" aria-label={`Select ${member.fullName}`} checked={selected.includes(member.id)} onChange={() => toggleSelected(member.id)}/></td>

                    <td>
                      <span className="stm-employee-id">
                        {member.employeeNumber}
                      </span>
                    </td>

                    <td className="stm-name">
                      {member.fullName}
                    </td>

                    <td>{member.designation || "—"}</td>

                    <td>{member.username}</td>

                    <td>{member.phoneNumber || "—"}</td>

                    <td>{member.qualification || "—"}</td>

                    <td>
                      {member.createdAt
                        ? new Date(
                            member.createdAt
                          ).toLocaleDateString("en-IN")
                        : "—"}
                    </td>

                    <td><span className={`stm-status stm-status-${accountStatus(member).toLowerCase()}`}>
                      {accountStatus(member)}
                    </span></td>
                    <td>
                      {memberActions(member)}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div></div>

        )}

      </div>

      <Pagination page={currentPage} totalPages={pageCount} pageSize={pageSize} totalRecords={totalRecords} disabled={staffLoading || !!listError} onPageChange={setPage} onSizeChange={size=>{setPageSize(size);setPage(1);}} />
      <dialog ref={dialogRef} className="stm-deactivation-dialog"
        aria-labelledby="stm-deactivation-title" aria-describedby="stm-deactivation-description"
        onCancel={event => { event.preventDefault(); closeDeactivation(); }}>
        {deactivatingStaff && (
          <form onSubmit={handleDeactivate} aria-busy={deactivationLoading}>
            <div className="stm-card-heading">
              <h3 id="stm-deactivation-title"><AlertTriangle size={22} /> Deactivate staff account?</h3>
              <button type="button" className="stm-icon-btn" aria-label="Close confirmation"
                disabled={deactivationLoading} onClick={closeDeactivation}><X size={20} /></button>
            </div>
            <p className="stm-deactivation-person">{deactivatingStaff.fullName} — {deactivatingStaff.employeeNumber}</p>
            <p id="stm-deactivation-description">This account will lose access to the application. Existing staff records, attendance and class assignments will be preserved.</p>
            <div className="stm-field stm-reason-field">
              <label htmlFor="stm-deactivation-reason">Reason for deactivation <span className="stm-required">*</span></label>
              <textarea id="stm-deactivation-reason" value={reason} rows={4} required minLength={5} maxLength={500}
                disabled={deactivationLoading} onChange={event => setReason(event.target.value)}
                aria-describedby="stm-reason-help" placeholder="Enter the reason for deactivation" />
              <small id="stm-reason-help">5–500 characters · {reason.length}/500</small>
            </div>
            {deactivationError && <div className="stm-alert stm-error" role="alert">{deactivationError}</div>}
            <div className="stm-form-actions">
              <button type="button" className="stm-btn stm-btn-secondary" autoFocus
                disabled={deactivationLoading} onClick={closeDeactivation}>Cancel</button>
              <button type="submit" className="stm-btn stm-btn-danger"
                disabled={deactivationLoading || reason.trim().length < 5 || reason.trim().length > 500}>
                <UserX size={18} /> {deactivationLoading ? "Deactivating..." : "Deactivate Account"}
              </button>
            </div>
          </form>
        )}
      </dialog>
      <dialog ref={restoreDialogRef} className="stm-deactivation-dialog stm-restore-dialog"
        aria-labelledby="stm-restore-title" aria-describedby="stm-restore-description"
        onCancel={event => { event.preventDefault(); closeRestore(); }}>
        {restoringStaff && (
          <form onSubmit={handleRestore} aria-busy={restoreLoading}>
            <div className="stm-card-heading">
              <h3 id="stm-restore-title"><UserCheck size={22} /> Restore staff account?</h3>
              <button type="button" className="stm-icon-btn" aria-label="Close restoration confirmation"
                disabled={restoreLoading} onClick={closeRestore}><X size={20} /></button>
            </div>
            <p className="stm-deactivation-person">{restoringStaff.fullName} — {restoringStaff.employeeNumber}</p>
            <p id="stm-restore-description">This account will regain login access using its existing credentials. Employee ID, attendance and class assignments will be preserved.</p>
            {restoreError && <div className="stm-alert stm-error" role="alert">{restoreError}</div>}
            <div className="stm-form-actions">
              <button type="button" className="stm-btn stm-btn-secondary" autoFocus disabled={restoreLoading} onClick={closeRestore}>Cancel</button>
              <button type="submit" className="stm-btn stm-btn-restore" disabled={restoreLoading}>
                <UserCheck size={18} /> {restoreLoading ? "Restoring..." : "Restore Account"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </section>

  );

}

export default StaffManagement;