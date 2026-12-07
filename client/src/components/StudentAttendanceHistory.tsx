
import { useEffect, useState } from "react";

import {
    Users,
    UserCheck,
    UserX,
    CalendarDays,
    TrendingUp,
    RefreshCw
} from "lucide-react";

import {
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Tooltip,
    Legend
} from "recharts";

import { apiRequest } from "../services/api";

// ========================================
// TYPESCRIPT INTERFACES
// ========================================

interface SchoolClass {
    id: number;
    className: string;
    section: string;
}

interface ClassesResponse {
    success: boolean;
    classes: SchoolClass[];
}

interface Student {
    id: number;
    admissionNumber: string;
    fullName: string;
    gender: string | null;
    classId: number | null;
    className: string | null;
    section: string | null;
}

interface StudentsResponse {
    success: boolean;
    students: Student[];
    pagination: {
        currentPage: number;
        totalPages: number;
        totalRecords: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
    };
}

interface AttendanceRecord {
    id: number;
    attendanceDate: string;
    status: "present" | "absent" | "leave";
    classId: number;
    className: string | null;
    section: string | null;
}

interface StudentHistoryResponse {
    success: boolean;
    month: number;
    year: number;
    student: Student;
    recordedAttendanceDays: number;
    overall: {
        totalRecords: number;
        present: number;
        absent: number;
        leave: number;
        attendancePercentage: number;
    };
    attendance: AttendanceRecord[];
}

interface Props {
    refreshKey: number;
}

// ========================================
// HELPERS
// ========================================

const COLORS = {
    overall: "#79512e",
    present: "#28864b",
    absent: "#dc5353",
    leave: "#e6b94c"
};

const getCurrentMonth = () =>
    new Date(
        Date.now() + 330 * 60 * 1000
    ).toISOString().slice(0, 7);

const formatDate = (date: string) =>
    new Date(`${date.slice(0, 10)}T00:00:00Z`)
        .toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC"
        });

const formatClass = (
    className: string | null,
    section: string | null
) =>
    className
        ? `${className}${section ? ` - ${section}` : ""}`
        : "Not available";

// ========================================
// MAIN COMPONENT
// ========================================

export default function StudentAttendanceHistory({
    refreshKey
}: Props) {

    const [classes, setClasses] =
        useState<SchoolClass[]>([]);

    const [students, setStudents] =
        useState<Student[]>([]);

    const [selectedClass, setSelectedClass] =
        useState("");

    const [search, setSearch] =
        useState("");

    const [selectedStudent, setSelectedStudent] =
        useState<Student | null>(null);

    const [month, setMonth] =
        useState(getCurrentMonth);

    const [page, setPage] =
        useState(1);

    const [totalPages, setTotalPages] =
        useState(1);

    const [history, setHistory] =
        useState<StudentHistoryResponse | null>(null);

    const [loadingClasses, setLoadingClasses] =
        useState(true);

    const [loadingStudents, setLoadingStudents] =
        useState(true);

    const [loadingHistory, setLoadingHistory] =
        useState(false);

    const [classError, setClassError] =
        useState("");

    const [studentError, setStudentError] =
        useState("");

    const [historyError, setHistoryError] =
        useState("");

    const [loadedKey, setLoadedKey] =
        useState("");

    const [studentsLoadedKey, setStudentsLoadedKey] =
        useState("");

    const studentId = selectedStudent?.id;

    const requestKey =
        `${studentId}:${month}:${refreshKey}`;

    const studentsRequestKey =
        `${selectedClass}:${search}:${page}:${refreshKey}`;

    // ========================================
    // FETCH CLASSES
    // ========================================

    useEffect(() => {

        const controller = new AbortController();

        const fetchClasses = async () => {

            setLoadingClasses(true);
            setClassError("");

            try {

                const response =
                    await apiRequest<ClassesResponse>(
                        "/principal/classes",
                        {
                            signal: controller.signal
                        }
                    );

                if (controller.signal.aborted) return;

                setClasses(response.classes);

            } catch (err) {

                if (controller.signal.aborted) return;

                setClassError(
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

    }, [refreshKey]);

    // ========================================
    // SEARCH AND FETCH STUDENTS
    // ========================================

    useEffect(() => {

        const controller = new AbortController();

        setLoadingStudents(true);
        setStudentError("");
        setStudents([]);
        setStudentsLoadedKey("");

        const fetchStudents = async () => {

            try {

                const params = new URLSearchParams();

                params.set("page", String(page));
                params.set("limit", "20");

                if (selectedClass) {
                    params.set("classId", selectedClass);
                }

                if (search.trim()) {
                    params.set("search", search.trim());
                }

                const response =
                    await apiRequest<StudentsResponse>(
                        `/principal/students?${params}`,
                        {
                            signal: controller.signal
                        }
                    );

                if (controller.signal.aborted) return;

                setStudents(response.students);

                setTotalPages(
                    Math.max(
                        1,
                        response.pagination.totalPages
                    )
                );

                setStudentsLoadedKey(studentsRequestKey);

            } catch (err) {

                if (controller.signal.aborted) return;

                setStudentError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load students."
                );

            } finally {

                if (!controller.signal.aborted) {
                    setLoadingStudents(false);
                }
            }
        };

        // Wait briefly while the user types.

        const timer = window.setTimeout(
            () => void fetchStudents(),
            350
        );

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };

    }, [
        selectedClass,
        search,
        page,
        refreshKey,
        studentsRequestKey
    ]);

    // ========================================
    // FETCH STUDENT ATTENDANCE HISTORY
    // ========================================

    useEffect(() => {

        setHistory(null);
        setHistoryError("");
        setLoadedKey("");

        if (!studentId || !month) {
            setLoadingHistory(false);
            return;
        }

        const controller = new AbortController();

        const fetchHistory = async () => {

            setLoadingHistory(true);

            try {

                const [year, selectedMonth] =
                    month.split("-");

                const params = new URLSearchParams({
                    year,
                    month: String(Number(selectedMonth))
                });

                const response =
                    await apiRequest<StudentHistoryResponse>(
                        `/principal/attendance/student/${studentId}?${params}`,
                        {
                            signal: controller.signal
                        }
                    );

                if (controller.signal.aborted) return;

                setHistory(response);
                setLoadedKey(requestKey);

            } catch (err) {

                if (controller.signal.aborted) return;

                setHistoryError(
                    err instanceof Error
                        ? err.message
                        : "Unable to retrieve attendance history."
                );

            } finally {

                if (!controller.signal.aborted) {
                    setLoadingHistory(false);
                }
            }
        };

        void fetchHistory();

        return () => controller.abort();

    }, [studentId, month, refreshKey, requestKey]);

    // ========================================
    // PREPARE DISPLAY DATA
    // ========================================

    const currentHistory =
        loadedKey === requestKey
            ? history
            : null;

    const currentStudents =
        studentsLoadedKey === studentsRequestKey
            ? students
            : [];

    const chartData = currentHistory
        ? [
            {
                name: "Present",
                value: currentHistory.overall.present,
                color: COLORS.present
            },
            {
                name: "Absent",
                value: currentHistory.overall.absent,
                color: COLORS.absent
            },
            {
                name: "Leave",
                value: currentHistory.overall.leave,
                color: COLORS.leave
            }
        ].filter(item => item.value > 0)
        : [];

    const statistics = currentHistory
        ? [
            {
                label: "Recorded Days",
                value: currentHistory.recordedAttendanceDays,
                color: COLORS.overall,
                icon: CalendarDays
            },
            {
                label: "Present Days",
                value: currentHistory.overall.present,
                color: COLORS.present,
                icon: UserCheck
            },
            {
                label: "Absent Days",
                value: currentHistory.overall.absent,
                color: COLORS.absent,
                icon: UserX
            },
            {
                label: "Leave Days",
                value: currentHistory.overall.leave,
                color: "#b68a18",
                icon: CalendarDays
            },
            {
                label: "Attendance Percentage",
                value:
                    currentHistory.overall.totalRecords > 0
                        ? `${currentHistory.overall.attendancePercentage.toFixed(1)}%`
                        : "N/A",
                color: COLORS.present,
                icon: TrendingUp
            }
        ]
        : [];

    // ========================================
    // RENDER UI
    // ========================================

    return (

        <>

            {/* Student filters */}

            <div className="pa-filters">

                <div className="pa-field">

                    <label htmlFor="sh-class">
                        Select Class
                    </label>

                    <select
                        id="sh-class"
                        value={selectedClass}
                        disabled={loadingClasses}
                        onChange={event => {
                            setSelectedClass(event.target.value);
                            setSelectedStudent(null);
                            setPage(1);
                        }}
                    >

                        <option value="">
                            All Classes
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

                <div className="pa-field">

                    <label htmlFor="sh-search">
                        Search Student
                    </label>

                    <input
                        id="sh-search"
                        type="search"
                        placeholder="Name or admission number"
                        value={search}
                        onChange={event => {
                            setSearch(event.target.value);
                            setSelectedStudent(null);
                            setPage(1);
                        }}
                    />

                </div>

                <div className="pa-field">

                    <label htmlFor="sh-student">
                        Select Student
                    </label>

                    <select
                        id="sh-student"
                        value={selectedStudent?.id ?? ""}
                        disabled={
                            loadingStudents ||
                            studentsLoadedKey !== studentsRequestKey
                        }
                        onChange={event => {

                            const student =
                                currentStudents.find(
                                    item =>
                                        String(item.id) ===
                                        event.target.value
                                );

                            setSelectedStudent(student ?? null);
                        }}
                    >

                        <option value="">

                            {loadingStudents
                                ? "Loading students..."
                                : currentStudents.length === 0
                                    ? "No students found"
                                    : "Choose a student"}

                        </option>

                        {currentStudents.map(item => (

                            <option
                                key={item.id}
                                value={item.id}
                            >
                                {item.admissionNumber} - {item.fullName}
                            </option>

                        ))}

                    </select>

                </div>

                <div className="pa-field">

                    <label htmlFor="sh-month">
                        Select Month
                    </label>

                    <input
                        id="sh-month"
                        type="month"
                        min="2000-01"
                        max={getCurrentMonth()}
                        value={month}
                        onChange={event =>
                            setMonth(event.target.value)
                        }
                    />

                </div>

            </div>

            {/* Student pagination */}

            {totalPages > 1 && (

                <div className="pa-section-title">

                    <button
                        type="button"
                        className="pa-refresh"
                        disabled={page <= 1 || loadingStudents}
                        onClick={() => {
                            setSelectedStudent(null);
                            setPage(value => value - 1);
                        }}
                    >
                        Previous
                    </button>

                    <span>
                        Student list: Page {page} of {totalPages}
                    </span>

                    <button
                        type="button"
                        className="pa-refresh"
                        disabled={
                            page >= totalPages ||
                            loadingStudents
                        }
                        onClick={() => {
                            setSelectedStudent(null);
                            setPage(value => value + 1);
                        }}
                    >
                        Next
                    </button>

                </div>

            )}

            {/* Error messages */}

            {classError && (
                <div className="pa-error" role="alert">
                    {classError}
                </div>
            )}

            {studentError && (
                <div className="pa-error" role="alert">
                    {studentError}
                </div>
            )}

            {historyError && (
                <div className="pa-error" role="alert">
                    {historyError}
                </div>
            )}

            {/* Empty state */}

            {!selectedStudent && (

                <div className="pa-empty">

                    <Users size={35} />

                    <p>
                        Select a student to view
                        monthly attendance history.
                    </p>

                </div>

            )}

            {selectedStudent && !month && (

                <div className="pa-empty">
                    Select a month.
                </div>

            )}

            {/* Loading state */}

            {loadingHistory && (

                <div className="pa-empty">

                    <RefreshCw
                        size={30}
                        className="pa-spin"
                    />

                    <p>Loading student attendance...</p>

                </div>

            )}

            {/* Student attendance details */}

            {currentHistory && !loadingHistory && (

                <>

                    <div className="pa-chart-card">

                        <h3>
                            {currentHistory.student.fullName}
                        </h3>

                        <div className="pa-gender-details">

                            <div>
                                <span>Admission Number</span>
                                <strong>
                                    {currentHistory.student.admissionNumber}
                                </strong>
                            </div>

                            <div>
                                <span>Current Class</span>
                                <strong>
                                    {formatClass(
                                        currentHistory.student.className,
                                        currentHistory.student.section
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Gender</span>
                                <strong>
                                    {currentHistory.student.gender ?? "N/A"}
                                </strong>
                            </div>

                        </div>

                    </div>

                    {/* Statistics cards */}

                    <h3 className="pa-subheading">
                        Student Attendance Overview
                    </h3>

                    <div className="pa-stats-grid">

                        {statistics.map(item => (

                            <div
                                className="pa-stat-card"
                                key={item.label}
                            >

                                <div
                                    className="pa-stat-icon"
                                    style={{
                                        color: item.color,
                                        backgroundColor:
                                            `${item.color}15`
                                    }}
                                >
                                    <item.icon size={23} />
                                </div>

                                <p>{item.label}</p>

                                <h3 style={{ color: item.color }}>
                                    {item.value}
                                </h3>

                            </div>

                        ))}

                    </div>

                    {/* Attendance distribution */}

                    <div className="pa-chart-card">

                        <h3>Attendance Distribution</h3>

                        {chartData.length === 0 ? (

                            <div className="pa-empty">
                                No attendance recorded
                                for this month.
                            </div>

                        ) : (

                            <div className="pa-chart-area">

                                <ResponsiveContainer
                                    width="100%"
                                    height="100%"
                                >

                                    <PieChart>

                                        <Pie
                                            data={chartData}
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius={60}
                                            outerRadius={95}
                                            paddingAngle={3}
                                        >

                                            {chartData.map(item => (

                                                <Cell
                                                    key={item.name}
                                                    fill={item.color}
                                                />

                                            ))}

                                        </Pie>

                                        <Tooltip />
                                        <Legend />

                                    </PieChart>

                                </ResponsiveContainer>

                            </div>

                        )}

                    </div>

                    {/* Attendance history table */}

                    <div className="pa-table-card">

                        <h3>Daily Attendance History</h3>

                        <div className="pa-table-wrapper">

                            <table className="pa-table">

                                <thead>
                                    <tr>
                                        <th>S.No</th>
                                        <th>Date</th>
                                        <th>Class</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {currentHistory.attendance.map(
                                        (item, index) => (

                                            <tr key={item.id}>

                                                <td>{index + 1}</td>

                                                <td>
                                                    {formatDate(
                                                        item.attendanceDate
                                                    )}
                                                </td>

                                                <td>
                                                    {formatClass(
                                                        item.className,
                                                        item.section
                                                    )}
                                                </td>

                                                <td
                                                    className={
                                                        item.status === "present"
                                                            ? "pa-green"
                                                            : item.status === "absent"
                                                                ? "pa-red"
                                                                : "pa-yellow"
                                                    }
                                                >
                                                    <strong>
                                                        {item.status
                                                            .charAt(0)
                                                            .toUpperCase() +
                                                            item.status.slice(1)}
                                                    </strong>
                                                </td>

                                            </tr>

                                        )
                                    )}

                                    {currentHistory.attendance.length === 0 && (

                                        <tr>
                                            <td colSpan={4}>
                                                No attendance records found.
                                            </td>
                                        </tr>

                                    )}

                                </tbody>

                            </table>

                        </div>

                        <p className="pa-note">
                            Attendance percentage is calculated
                            using recorded attendance entries only.
                            Unmarked days are not counted as absences.
                            Class details in the table represent
                            the class associated with each record.
                        </p>

                    </div>

                </>

            )}

        </>

    );
}
