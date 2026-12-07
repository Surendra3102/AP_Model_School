import { useEffect, useState } from "react";
import { UserRound, GraduationCap, ShieldCheck, RefreshCw } from "lucide-react";
import { apiRequest } from "../services/api";

interface StaffProfileData {
  id: number;
  userId: number;
  employeeNumber: string;
  fullName: string;
  designation: string | null;
  username: string;
  email: string | null;
  emailVerifiedAt: string | null;
  phoneNumber: string | null;
  qualification: string | null;
  specialization: string | null;
  university: string | null;
  graduationYear: number | null;
  experienceYears: number | null;
  createdAt: string | null;
}
interface ProfileResponse {
  success: boolean;
  staff: StaffProfileData;
}
function Field({ label, value }: { label: string; value: string | number | null }) {
  return <div className="staff-form-group"><label>{label}</label><p style={{ overflowWrap: "anywhere" }}>{value ?? "Not provided"}</p></div>;
}
export default function StaffProfile() {
  const [profile, setProfile] = useState<StaffProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const loadProfile = async () => {
      setLoading(true);
      setError("");
      setProfile(null);
      try {
        const data = await apiRequest<ProfileResponse>("/staff/profile", { signal: controller.signal });
        if (!controller.signal.aborted) setProfile(data.staff);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load profile.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void loadProfile();
    return () => controller.abort();
  }, [refreshKey]);
  const initials = profile?.fullName.trim().split(/\s+/).slice(0, 2).map(name => name.charAt(0).toUpperCase()).join("") || "S";
  const joinedDate = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : null;
  return (
    <section className="sa-container">
      <div className="sa-heading">
        <div><h2>My Profile</h2><p>View your personal and professional information.</p></div>
        <button type="button" className="sa-refresh" disabled={loading} onClick={() => setRefreshKey(key => key + 1)}><RefreshCw size={17} /> Refresh</button>
      </div>
      {error && <div className="sa-error" role="alert">{error}</div>}
      {loading ? <div className="sa-empty" role="status"><RefreshCw size={30} className="sa-spin" /><p>Loading profile...</p></div> : profile ? (
        <>
          <div className="staff-summary">
            <div className="profile-avatar">{initials}</div>
            <div><h2>{profile.fullName}</h2><p>{profile.designation || "Staff"}</p><p>{profile.employeeNumber} · Staff</p></div>
          </div>
          <div className="staff-form-card">
            <div className="staff-form-heading"><div><h3><UserRound size={19} /> Personal Information</h3></div></div>
            <div className="staff-form-grid">
              <Field label="Full Name" value={profile.fullName} />
              <Field label="Employee Number" value={profile.employeeNumber} />
              <Field label="Email Address" value={profile.email} />
              <Field label="Phone Number" value={profile.phoneNumber} />
              <Field label="Designation" value={profile.designation} />
              <Field label="Role" value="Staff" />
            </div>
          </div>
          <div className="staff-form-card">
            <div className="staff-form-heading"><div><h3><GraduationCap size={19} /> Educational Qualifications</h3></div></div>
            <div className="staff-form-grid">
              <Field label="Qualification" value={profile.qualification} />
              <Field label="Specialization" value={profile.specialization} />
              <Field label="University / College" value={profile.university} />
              <Field label="Graduation Year" value={profile.graduationYear} />
              <Field label="Experience" value={profile.experienceYears == null ? null : `${profile.experienceYears} years`} />
            </div>
          </div>
          <div className="staff-form-card">
            <div className="staff-form-heading"><div><h3><ShieldCheck size={19} /> Account Information</h3></div></div>
            <div className="staff-form-grid">
              <Field label="Username" value={profile.username} />
              <Field label="Account Role" value="Staff" />
              <Field label="Email Verification" value={!profile.email ? "No email registered" : profile.emailVerifiedAt ? "Verified" : "Not verified"} />
              <Field label="Joined Date" value={joinedDate} />
            </div>
          </div>
        </>
      ) : !error ? <div className="sa-empty">No profile found.</div> : null}
    </section>
  );
}
