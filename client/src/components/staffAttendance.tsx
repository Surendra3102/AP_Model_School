
import { useEffect, useState } from "react";

import {
    Users,
    UserCheck,
    UserX,
    CalendarDays,
    ClipboardCheck,
    RefreshCw,
    Save,
    School,
    Search
} from "lucide-react";

import "./staffAttendance.css";
import { apiRequest } from "../services/api";

// TypeScript interfaces

type AttendanceStatus =
    "present" | "absent" | "leave";

interface AssignedClass {
    id: number;
    className: string;
    section: string;
    totalStudents: number;
}

interface Student {
    id: number;
    admissionNumber: string;
    fullName: string;
    gender: string | null;
    classId: number;
}

interface AttendanceRow {
    studentId: number;
    admissionNumber: string;
    fullName: string;
    status: AttendanceStatus | "";
}

interface ClassesResponse {
    success: boolean;
    totalClasses: number;
    classes: AssignedClass[];
}

interface StudentsResponse {
    success: boolean;
    totalStudents: number;
    students: Student[];
}

interface AttendanceResponse {
    success: boolean;
    attendanceExists: boolean;
    attendance: AttendanceRow[];
}

interface SaveResponse {
    success: boolean;
    message: string;
    updatedRecords?: number;
}

// Get today's date in Indian timezone

const getToday = () => {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
};

export default function StaffAttendance() {

    // State management

    const [classes, setClasses] =
        useState<AssignedClass[]>([]);

    const [selectedClass, setSelectedClass] =
        useState("");

    const [attendanceDate, setAttendanceDate] =
        useState(getToday);

    const [rows, setRows] =
        useState<AttendanceRow[]>([]);

    const [attendanceExists, setAttendanceExists] =
        useState(false);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [dirty, setDirty] = useState(false);
    const canDiscard = () => !dirty || window.confirm("Discard unsaved attendance changes?");

    const [loadingClasses, setLoadingClasses] =
        useState(true);

    const [loading, setLoading] =
        useState(false);

    const [saving, setSaving] =
        useState(false);

    const [loadedKey, setLoadedKey] =
        useState("");

    const [refreshKey, setRefreshKey] =
        useState(0);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const selectionKey =
        `${selectedClass}:${attendanceDate}:${refreshKey}`;

    const ready =
        Boolean(selectedClass) &&
        loadedKey === selectionKey &&
        !loading &&
        !loadingClasses;

    const busy = loading || saving || loadingClasses;

    useEffect(() => { if (!dirty) return; const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty]);

    // 1. Retrieve assigned classes

    useEffect(() => {

        const controller = new AbortController();

        const fetchClasses = async () => {

            setLoadingClasses(true);

            try {

                const data =
                    await apiRequest<ClassesResponse>(
                        "/staff/classes",
                        {
                            signal: controller.signal
                        }
                    );

                if (controller.signal.aborted) return;

                setClasses(data.classes);

                if (data.classes.length > 0) {
                    setSelectedClass(
                        String(data.classes[0].id)
                    );
                }

            } catch (err) {

                if (controller.signal.aborted) return;

                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load classes."
                );

            } finally {

                if (!controller.signal.aborted) {
                    setLoadingClasses(false);
                }
            }
        };

        void fetchClasses();

        return () => controller.abort();

    }, []);

    // 2. Load attendance whenever class or date changes

    useEffect(() => {

        if (!selectedClass || !attendanceDate) {
            setRows([]);
            setLoadedKey("");
            return;
        }

        const controller = new AbortController();

        const loadAttendance = async () => {

            setLoading(true);
            setError("");
            setRows([]);
            setLoadedKey("");
            setAttendanceExists(false);

            try {

                const params = new URLSearchParams({
                    classId: selectedClass,
                    date: attendanceDate
                });

                const data =
                    await apiRequest<AttendanceResponse>(
                        `/staff/attendance?${params}`,
                        {
                            signal: controller.signal
                        }
                    );

                if (controller.signal.aborted) return;

                // Existing attendance: use historical records

                if (data.attendanceExists) {

                    setRows(data.attendance);
                    setDirty(false);
                    setAttendanceExists(true);

                } else {

                    // New attendance: load current students

                    const studentsData =
                        await apiRequest<StudentsResponse>(
                            `/staff/classes/${selectedClass}/students`,
                            {
                                signal: controller.signal
                            }
                        );

                    if (controller.signal.aborted) return;

                    const attendanceRows: AttendanceRow[] =
                        studentsData.students.map(student => ({
                            studentId: student.id,
                            admissionNumber:
                                student.admissionNumber,
                            fullName: student.fullName,
                            status: ""
                        }));

                    setRows(attendanceRows);
                    setDirty(false);
                    setAttendanceExists(false);
                }

                setLoadedKey(
                    `${selectedClass}:${attendanceDate}:${refreshKey}`
                );

            } catch (err) {

                if (controller.signal.aborted) return;

                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load attendance."
                );

            } finally {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        void loadAttendance();

        return () => controller.abort();

    }, [selectedClass, attendanceDate, refreshKey]);

    // 3. Change individual attendance status

    const handleStatusChange = (
        studentId: number,
        status: AttendanceStatus
    ) => {

        setSuccess("");
        setDirty(true);

        setRows(previous =>
            previous.map(student =>
                student.studentId === studentId
                    ? { ...student, status }
                    : student
            )
        );
    };

    // 4. Mark all students present

    const markAllPresent = () => {
        if (!window.confirm("Mark every student in this class present, including students hidden by filters?")) return;
        setDirty(true);

        setSuccess("");

        setRows(previous =>
            previous.map(student => ({
                ...student,
                status: "present"
            }))
        );
    };

    // 5. Calculate live statistics

    const activeRows = ready ? rows : [];

    const totalStudents = activeRows.length;

    const present = activeRows.filter(
        student => student.status === "present"
    ).length;

    const absent = activeRows.filter(
        student => student.status === "absent"
    ).length;

    const leave = activeRows.filter(
        student => student.status === "leave"
    ).length;

    const unmarked = activeRows.filter(
        student => student.status === ""
    ).length;

    const attendancePercentage =
        totalStudents > 0
            ? ((present / totalStudents) * 100).toFixed(1)
            : "0.0";

    // 6. Search students

    const filteredRows = activeRows.filter(student => {

        const query = search.trim().toLowerCase();

        return (
            (student.fullName.toLowerCase().includes(query) ||
            student.admissionNumber.toLowerCase().includes(query)) && (statusFilter === "all" || (student.status || "unmarked") === statusFilter)
        );
    });

    // 7. Submit or update attendance

    const handleSave = async () => {

        setError("");
        setSuccess("");

        if (!ready || saving) return;

        if (rows.length === 0) {
            setError("No students available.");
            return;
        }

        if (unmarked > 0) {
            setError(
                "Please mark attendance for every student."
            );
            return;
        }

        setSaving(true);

        try {

            const payload = {
                classId: Number(selectedClass),
                attendanceDate,
                attendance: rows.map(student => ({
                    studentId: student.studentId,
                    status: student.status
                }))
            };

            const response =
                await apiRequest<SaveResponse>(
                    "/staff/attendance",
                    {
                        method: attendanceExists
                            ? "PUT"
                            : "POST",

                        body: JSON.stringify(payload)
                    }
                );

            setSuccess(response.message);
            setDirty(false);

            setAttendanceExists(true);

            // Reload saved database records
            setRefreshKey(previous => previous + 1);

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to save attendance."
            );

        } finally {

            setSaving(false);
        }
    };

    // 8. Render UI

    return (

        <section className="sat-container">

            <div className="sat-heading">

                <div>
                    <small>ACADEMICS / DAILY REGISTER</small><h2>Attendance Management</h2>

                    <p>
                        Manage daily student attendance
                        for your assigned classes.
                    </p>
                </div>

                <button
                    type="button"
                    className="sat-refresh"
                    disabled={busy || !selectedClass}
                    onClick={() => {
                        if (!canDiscard()) return;
                        setSuccess("");
                        setRefreshKey(value => value + 1);
                    }}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>

            </div>

            {/* Notifications */}

            {error && (
                <div className="sat-error" role="alert">
                    {error}
                </div>
            )}

            {success && (
                <div className="sat-success" role="status">
                    {success}
                </div>
            )}

            {/* Class and date selection */}

            <div className="sat-filter-card">

                <div className="sat-field">

                    <label htmlFor="sat-class">
                        <School size={17} />
                        Assigned Class
                    </label>

                    <select
                        id="sat-class"
                        value={selectedClass}
                        disabled={busy || classes.length === 0}
                        onChange={event => {
                            if (!canDiscard()) return;
                            setSuccess("");
                            setSearch("");
                            setSelectedClass(event.target.value);
                        }}
                    >

                        <option value="">
                            Select class
                        </option>

                        {classes.map(item => (

                            <option
                                key={item.id}
                                value={item.id}
                            >
                                {item.className} - {item.section}
                            </option>

                        ))}

                    </select>

                </div>

                <div className="sat-field">

                    <label htmlFor="sat-date">
                        <CalendarDays size={17} />
                        Attendance Date
                    </label>

                    <input
                        id="sat-date"
                        type="date"
                        value={attendanceDate}
                        max={getToday()}
                        disabled={busy}
                        onChange={event => {
                            if (!canDiscard()) return;
                            setSuccess("");
                            setAttendanceDate(event.target.value);
                        }}
                    />

                </div>

                {ready && (
                    <div className="sat-mode">

                        <span className={
                            attendanceExists
                                ? "sat-mode-existing"
                                : "sat-mode-new"
                        }>
                            {attendanceExists
                                ? "Edit Attendance"
                                : "New Attendance"}
                        </span>

                    </div>
                )}

            </div>

            {/* No assigned classes */}

            {!loadingClasses &&
                classes.length === 0 &&
                !error && (

                <div className="sat-empty">

                    <School size={42} />

                    <h3>No assigned classes</h3>

                    <p>
                        Contact the Principal to assign
                        a class to your account.
                    </p>

                </div>

            )}

            {/* Statistics */}

            <div className="sat-stats-grid">

                <div className="sat-stat-card">
                    <Users size={24} />
                    <p>Total Students</p>
                    <h3>{totalStudents}</h3>
                </div>

                <div className="sat-stat-card sat-present">
                    <UserCheck size={24} />
                    <p>Present</p>
                    <h3>{present}</h3>
                </div>

                <div className="sat-stat-card sat-absent">
                    <UserX size={24} />
                    <p>Absent</p>
                    <h3>{absent}</h3>
                </div>

                <div className="sat-stat-card sat-leave">
                    <CalendarDays size={24} />
                    <p>Leave</p>
                    <h3>{leave}</h3>
                </div>

            </div>

            {/* Attendance percentage */}

            <div className="sat-progress-card">

                <div className="sat-progress-heading">

                    <div>
                        <h3>Attendance Percentage</h3><p>Marking completion: {totalStudents ? Math.round((totalStudents-unmarked)/totalStudents*100) : 0}% ({totalStudents-unmarked}/{totalStudents})</p>
                        <p>{unmarked} students unmarked</p>
                    </div>

                    <strong>
                        {attendancePercentage}%
                    </strong>

                </div>

                <div className="sat-progress-track">

                    {totalStudents > 0 && (

                        <>
                            <div
                                className="sat-progress-present"
                                style={{
                                    width: `${present / totalStudents * 100}%`
                                }}
                            />

                            <div
                                className="sat-progress-absent"
                                style={{
                                    width: `${absent / totalStudents * 100}%`
                                }}
                            />

                            <div
                                className="sat-progress-leave"
                                style={{
                                    width: `${leave / totalStudents * 100}%`
                                }}
                            />
                        </>

                    )}

                </div>

            </div>

            {/* Student attendance table */}

            <div className="sat-table-card">

                <div className="sat-table-header">

                    <div>
                        <h3>Student Attendance</h3>
                        <p>
                            Mark attendance for each student.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="sat-mark-all"
                        disabled={
                            busy ||
                            !ready ||
                            rows.length === 0
                        }
                        onClick={markAllPresent}
                    >
                        <ClipboardCheck size={17} />
                        Mark All Present
                    </button>

                </div>

                <div className="sat-search">

                    <Search size={18} />

                    <input
                        type="search"
                        aria-label="Search students"
                        placeholder="Search name or admission number..."
                        value={search}
                        onChange={event =>
                            setSearch(event.target.value)
                        }
                    />

                </div>

                <div className="sat-status-filter"><label htmlFor="sat-filter">Filter status</label><select id="sat-filter" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>{["all","present","absent","leave","unmarked"].map(s => <option key={s} value={s}>{s}</option>)}</select>{dirty && <span>Unsaved changes</span>}</div>
                {loading || loadingClasses ? (

                    <div className="sat-empty">
                        <RefreshCw
                            size={30}
                            className="sat-spin"
                        />
                        <p>Loading attendance...</p>
                    </div>

                ) : !ready ? (

                    <div className="sat-empty">
                        <p>
                            Select a class and date to load attendance.
                        </p>
                    </div>

                ) : filteredRows.length === 0 ? (

                    <div className="sat-empty">
                        <Users size={35} />
                        <p>No students found.</p>
                    </div>

                ) : (

                    <div className="sat-table-wrapper">

                        <table className="sat-table">

                            <thead>
                                <tr>
                                    <th>S.No</th>
                                    <th>Admission No.</th>
                                    <th>Student Name</th>
                                    <th>Status</th>
                                    <th>Mark Attendance</th>
                                </tr>
                            </thead>

                            <tbody>

                                {filteredRows.map(
                                    (student, index) => (

                                    <tr key={student.studentId}>

                                        <td data-label="No.">{index + 1}</td>

                                        <td>
                                            {student.admissionNumber}
                                        </td>

                                        <td>
                                            <strong>
                                                {student.fullName}
                                            </strong>
                                        </td>

                                        <td>
                                            <span className={
                                                `sat-status sat-status-${student.status || "unmarked"}`
                                            }>
                                                {student.status || "unmarked"}
                                            </span>
                                        </td>

                                        <td>

                                            <div className="sat-status-buttons">

                                                {(
                                                    [
                                                        "present",
                                                        "absent",
                                                        "leave"
                                                    ] as AttendanceStatus[]
                                                ).map(status => (

                                                    <button
                                                        key={status}
                                                        type="button"
                                                        disabled={busy}
                                                        aria-pressed={
                                                            student.status === status
                                                        }
                                                        aria-label={
                                                            `Mark ${student.fullName} ${status}`
                                                        }
                                                        className={
                                                            `sat-option sat-option-${status} ${
                                                                student.status === status
                                                                    ? "active"
                                                                    : ""
                                                            }`
                                                        }
                                                        onClick={() =>
                                                            handleStatusChange(
                                                                student.studentId,
                                                                status
                                                            )
                                                        }
                                                    >
                                                        {status}
                                                    </button>

                                                ))}

                                            </div>

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

                {/* Save attendance */}

                <div className="sat-footer">

                    <p>
                        {unmarked > 0
                            ? `${unmarked} students remaining`
                            : ready && rows.length > 0
                                ? "All students marked"
                                : "No attendance loaded"}
                    </p>

                    <button
                        type="button"
                        className="sat-save"
                        disabled={
                            busy ||
                            !ready ||
                            rows.length === 0 ||
                            unmarked > 0
                        }
                        onClick={handleSave}
                    >

                        {saving ? (

                            <RefreshCw
                                size={18}
                                className="sat-spin"
                            />

                        ) : (

                            <Save size={18} />

                        )}

                        {saving
                            ? "Saving..."
                            : attendanceExists
                                ? "Update Attendance"
                                : "Submit Attendance"}

                    </button>

                </div>

            </div>

        </section>

    );
}
