import "./StaffClassManagement.css";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
    Users,
    School,
    ClipboardCheck,
    UserPlus,
    Trash2,
    RefreshCw,
    Search,
    ShieldCheck
} from "lucide-react";

import { apiRequest } from "../services/api";

// TypeScript interfaces

interface Staff {
    id: number;
    employeeNumber: string;
    fullName: string;
    designation: string | null;
    username: string;
}

interface SchoolClass {
    id: number;
    className: string;
    section: string;
}

interface Assignment {
    id: number;
    staffId: number;
    employeeNumber: string;
    staffName: string;
    designation: string | null;
    classId: number;
    className: string;
    section: string;
    assignedAt: string;
}

interface StaffResponse {
    success: boolean;
    staff: Staff[];
}

interface ClassesResponse {
    success: boolean;
    totalClasses: number;
    classes: SchoolClass[];
}

interface AssignmentsResponse {
    success: boolean;
    totalAssignments: number;
    assignments: Assignment[];
}

interface MessageResponse {
    success: boolean;
    message: string;
}

const StaffClassManagement = () => {

    // State management

    const [staff, setStaff] = useState<Staff[]>([]);
    const [classes, setClasses] = useState<SchoolClass[]>([]);
    const [assignments, setAssignments] =
        useState<Assignment[]>([]);

    const [selectedStaff, setSelectedStaff] = useState("");
    const [selectedClass, setSelectedClass] = useState("");

    const [search, setSearch] = useState("");
    const [staffFilter, setStaffFilter] = useState("");
    const [classFilter, setClassFilter] = useState("");

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [deletingId, setDeletingId] =
        useState<number | null>(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Fetch staff, classes and assignments

    const fetchData = async () => {

        setLoading(true);
        setError("");

        try {

            const [
                staffResponse,
                classesResponse,
                assignmentsResponse
            ] = await Promise.all([

                apiRequest<StaffResponse>(
                    "/principal/staff"
                ),

                apiRequest<ClassesResponse>(
                    "/principal/classes"
                ),

                apiRequest<AssignmentsResponse>(
                    "/principal/staff-classes"
                )
            ]);

            setStaff(staffResponse.staff);
            setClasses(classesResponse.classes);
            setAssignments(
                assignmentsResponse.assignments
            );

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load assignment data."
            );

        } finally {
            setLoading(false);
        }
    };

    // Load data when component mounts

    useEffect(() => {
        void fetchData();
    }, []);

    // Check for duplicate assignments

    const isDuplicate = assignments.some(
        (assignment) =>
            assignment.staffId === Number(selectedStaff) &&
            assignment.classId === Number(selectedClass)
    );

    // Assign class to staff

    const handleAssignClass = async (
        event: FormEvent<HTMLFormElement>
    ) => {

        event.preventDefault();

        setError("");
        setSuccess("");

        if (!selectedStaff || !selectedClass) {
            setError("Please select staff and class.");
            return;
        }

        if (isDuplicate) {
            setError(
                "This class is already assigned to the staff member."
            );
            return;
        }

        setSubmitting(true);

        try {

            const response =
                await apiRequest<MessageResponse>(
                    "/principal/staff-classes",
                    {
                        method: "POST",
                        body: JSON.stringify({
                            staffId: Number(selectedStaff),
                            classId: Number(selectedClass)
                        })
                    }
                );

            setSuccess(response.message);

            setSelectedStaff("");
            setSelectedClass("");

            await fetchData();

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to assign class."
            );

        } finally {
            setSubmitting(false);
        }
    };

    // Remove class assignment

    const handleRemoveAssignment = async (
        assignment: Assignment
    ) => {

        const confirmed = window.confirm(
            `Remove ${assignment.className} - ` +
            `${assignment.section} from ` +
            `${assignment.staffName}?`
        );

        if (!confirmed) return;

        setDeletingId(assignment.id);
        setError("");
        setSuccess("");

        try {

            const response =
                await apiRequest<MessageResponse>(
                    `/principal/staff-classes/${assignment.id}`,
                    {
                        method: "DELETE"
                    }
                );

            setSuccess(response.message);

            await fetchData();

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to remove assignment."
            );

        } finally {
            setDeletingId(null);
        }
    };

    // Search and filter assignments

    const filteredAssignments = assignments.filter(
        (assignment) => {

            const keyword = search.trim().toLowerCase();

            const matchesSearch =
                assignment.staffName
                    .toLowerCase()
                    .includes(keyword) ||

                assignment.employeeNumber
                    .toLowerCase()
                    .includes(keyword) ||

                `${assignment.className} ${assignment.section}`
                    .toLowerCase()
                    .includes(keyword);

            const matchesStaff =
                !staffFilter ||
                assignment.staffId === Number(staffFilter);

            const matchesClass =
                !classFilter ||
                assignment.classId === Number(classFilter);

            return (
                matchesSearch &&
                matchesStaff &&
                matchesClass
            );
        }
    );

    // Calculate assigned staff count

    const assignedStaffCount = new Set(
        assignments.map(
            (assignment) => assignment.staffId
        )
    ).size;

    // Clear filters

    const clearFilters = () => {
        setSearch("");
        setStaffFilter("");
        setClassFilter("");
    };

    const busy =
        loading || submitting || deletingId !== null;

    return (

        <div className="aca-container"><header className="aca-heading"><h2>Staff Class Allocation</h2><p>Manage teaching responsibilities and attendance access.</p></header>

            {/* Statistics cards */}

            <div className="aca-stats">

                <div className="aca-stat-card">
                    <div className="aca-stat-icon">
                        <Users size={24} />
                    </div>

                    <div>
                        <p>Total Staff</p>
                        <h2>{staff.length}</h2>
                    </div>
                </div>

                <div className="aca-stat-card">
                    <div className="aca-stat-icon">
                        <School size={24} />
                    </div>

                    <div>
                        <p>Class Sections</p>
                        <h2>{classes.length}</h2>
                    </div>
                </div>

                <div className="aca-stat-card">
                    <div className="aca-stat-icon">
                        <ClipboardCheck size={24} />
                    </div>

                    <div>
                        <p>Total Assignments</p>
                        <h2>{assignments.length}</h2>
                    </div>
                </div>

                <div className="aca-stat-card">
                    <div className="aca-stat-icon">
                        <ShieldCheck size={24} />
                    </div>

                    <div>
                        <p>Assigned Staff</p>
                        <h2>{assignedStaffCount}</h2>
                    </div>
                </div>

            </div>

            {/* Messages */}

            {error && (
                <div className="aca-error" role="alert">
                    {error}
                </div>
            )}

            {success && (
                <div className="aca-success" role="status">
                    {success}
                </div>
            )}

            {/* Assignment form */}

            <div className="aca-card">

                <div className="aca-card-header">
                    <div>
                        <h2>Assign Class to Staff</h2>
                        <p>
                            Grant attendance access to
                            selected staff members.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="aca-secondary-btn"
                        onClick={fetchData}
                        disabled={busy}
                    >
                        <RefreshCw size={17} />
                        Refresh
                    </button>
                </div>

                <form onSubmit={handleAssignClass}>

                    <div className="aca-form-grid">

                        <div className="aca-field">

                            <label htmlFor="aca-staff">
                                Select Staff Member
                            </label>

                            <select
                                id="aca-staff"
                                value={selectedStaff}
                                onChange={(event) =>
                                    { setSelectedStaff(event.target.value); setSelectedClass(""); }
                                }
                                required
                                disabled={busy}
                            >
                                <option value="">
                                    Choose staff member
                                </option>

                                {staff.map((member) => (
                                    <option
                                        key={member.id}
                                        value={member.id}
                                    >
                                        {member.fullName}
                                        {" - "}
                                        {member.employeeNumber}
                                    </option>
                                ))}
                            </select>

                        </div>

                        <div className="aca-field">

                            <label>
                                Select Class & Section
                            </label>

<div id="aca-class" className="aca-cards" role="group" aria-label="Select class and section">{classes.map(c => { const assigned = assignments.some(a => a.staffId === Number(selectedStaff) && a.classId === c.id); return <button type="button" key={c.id} className="aca-tile" disabled={busy || !selectedStaff || assigned} aria-pressed={selectedClass === String(c.id)} onClick={() => setSelectedClass(String(c.id))}><School size={20}/><strong>{c.className} - {c.section}</strong><small>{assigned ? "Already assigned" : selectedClass === String(c.id) ? "Selected" : "Available"}</small></button>; })}</div>

                        </div>

                    </div>

                    {isDuplicate && (
                        <p className="aca-warning">
                            This class is already assigned
                            to the selected staff member.
                        </p>
                    )}

                    <button
                        type="submit"
                        className="aca-primary-btn"
                        disabled={
                            busy ||
                            isDuplicate ||
                            !selectedStaff ||
                            !selectedClass
                        }
                    >
                        <UserPlus size={18} />

                        {submitting
                            ? "Assigning..."
                            : "Assign Class"}
                    </button>

                </form>

            </div>

            {/* Assignment records */}

            <div className="aca-card">

                <div className="aca-card-header">
                    <div>
                        <h2>Class Assignments</h2>
                        <p>
                            Manage existing staff
                            access permissions.
                        </p>
                    </div>

                    <span className="aca-count">
                        {filteredAssignments.length} Records
                    </span>
                </div>

                {/* Search and filters */}

                <div className="aca-filters">

                    <div className="aca-search">
                        <Search size={18} />

                        <input
                            type="text"
                            aria-label="Search assignments"
                            placeholder="Search staff or class..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <select
                        aria-label="Filter by staff"
                        value={staffFilter}
                        onChange={(event) =>
                            setStaffFilter(event.target.value)
                        }
                    >
                        <option value="">All Staff</option>

                        {staff.map((member) => (
                            <option
                                key={member.id}
                                value={member.id}
                            >
                                {member.fullName}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Filter by class"
                        value={classFilter}
                        onChange={(event) =>
                            setClassFilter(event.target.value)
                        }
                    >
                        <option value="">All Classes</option>

                        {classes.map((schoolClass) => (
                            <option
                                key={schoolClass.id}
                                value={schoolClass.id}
                            >
                                {schoolClass.className}
                                {" - "}
                                {schoolClass.section}
                            </option>
                        ))}
                    </select>

                    <button
                        className="aca-secondary-btn"
                        onClick={clearFilters}
                    >
                        Clear Filters
                    </button>

                </div>

                {/* Assignment table */}

                <div className="aca-table-wrapper">

                    <table className="aca-table">

                        <thead>
                            <tr>
                                <th>Employee ID</th>
                                <th>Staff Name</th>
                                <th>Designation</th>
                                <th>Class</th>
                                <th>Section</th>
                                <th>Assigned Date</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (

                                <tr>
                                    <td
                                        colSpan={8}
                                        className="aca-empty"
                                    >
                                        Loading assignments...
                                    </td>
                                </tr>

                            ) : filteredAssignments.length === 0 ? (

                                <tr>
                                    <td
                                        colSpan={8}
                                        className="aca-empty"
                                    >
                                        {error
                                            ? "Unable to display records."
                                            : "No class assignments found."}
                                    </td>
                                </tr>

                            ) : (

                                filteredAssignments.map(
                                    (assignment) => (

                                        <tr key={assignment.id}>

                                            <td>
                                                {assignment.employeeNumber}
                                            </td>

                                            <td>
                                                <strong>
                                                    {assignment.staffName}
                                                </strong>
                                            </td>

                                            <td>
                                                {assignment.designation || "-"}
                                            </td>

                                            <td>
                                                {assignment.className}
                                            </td>

                                            <td>
                                                <span className="aca-section">
                                                    {assignment.section}
                                                </span>
                                            </td>

                                            <td>
                                                {assignment.assignedAt
                                                    ? new Date(
                                                        assignment.assignedAt
                                                    ).toLocaleDateString("en-IN")
                                                    : "-"}
                                            </td>

                                            <td>
                                                <span className="aca-status">
                                                    Assigned
                                                </span>
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="aca-delete-btn"
                                                    title="Remove assignment"
                                                    aria-label={
                                                        `Remove assignment for ${assignment.staffName}`
                                                    }
                                                    disabled={busy}
                                                    onClick={() =>
                                                        handleRemoveAssignment(
                                                            assignment
                                                        )
                                                    }
                                                >
                                                    <Trash2 size={17} />
                                                </button>
                                            </td>

                                        </tr>
                                    )
                                )
                            )}

                        </tbody>

                    </table>

                </div>

            </div>

        </div>
    );
};

export default StaffClassManagement;
