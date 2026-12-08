import { useState } from "react";

import {
  Users,
  GraduationCap,
  CalendarCheck,
  LayoutDashboard,
  School,
  ClipboardCheck,
  Newspaper,
  Bell,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/layout/DashboardLayout";

import ClassManagement from "../components/ClassManagement";

import StudentManagement from "../components/StudentManagement";

import StaffClassManagement from "../components/StaffClassManagement";

import PrincipalAttendance from "../components/PrincipalAttendance";

import DashboardOverview from "../components/DashboardOverview";

import SchoolChatbot from "../components/SchoolChatbot";

import StaffUpdates from "../components/StaffUpdates";
import StaffManagement from "../components/StaffManagement";
import NewsDashboard from "../components/news/NewsDashboard";
import { clearNewsCache } from "../services/newsCacheService";

// ==========================================
// DASHBOARD SECTION TYPE
// ==========================================

type DashboardSection =
  | "dashboard"
  | "classes"
  | "staff"
  | "students"
  | "staff-classes"
  | "attendance"
  | "news"
  | "updates";

// ==========================================
// SECTION DETAILS
// ==========================================

const sectionDetails: Record<
  DashboardSection,
  {
    title: string;
    description: string;
  }
> = {

  dashboard: {
    title: "Principal Dashboard",
    description:
      "Welcome back! Here's your school overview.",
  },

  classes: {
    title: "Class Management",
    description:
      "Manage school classes and sections.",
  },

  staff: {
    title: "Staff Management",
    description:
      "Create and manage school staff accounts.",
  },

  students: {
    title: "Student Management",
    description:
      "Register and manage school students.",
  },

  "staff-classes": {
    title: "Class Assignments",
    description:
      "Assign classes and manage staff access permissions.",
  },

  updates: {
    title: "Staff Updates",
    description: "Post exam notices, subject instructions, or private staff messages.",
  },

  news: {
    title: "News & Current Affairs",
    description: "Explore daily and historical newspaper articles.",
  },

  attendance: {
    title: "Attendance Reports",
    description:
      "Monitor student attendance and gender-wise reports.",
  },

};

// ==========================================
// SIDEBAR NAVIGATION
// ==========================================

const navigation = [

  {
    section: "dashboard",
    label: "Dashboard",
    Icon: LayoutDashboard,
  },

  {
    section: "classes",
    label: "Classes",
    Icon: School,
  },

  {
    section: "staff",
    label: "Staff Management",
    Icon: Users,
  },

  {
    section: "students",
    label: "Students",
    Icon: GraduationCap,
  },

  {
    section: "staff-classes",
    label: "Staff Assigning",
    Icon: ClipboardCheck,
  },

  {
    section: "attendance",
    label: "Attendance",
    Icon: CalendarCheck,
  },

  {
    section: "updates",
    label: "Staff Updates",
    Icon: Bell,
  },

  {
    section: "news",
    label: "News & Current Affairs",
    Icon: Newspaper,
  },

] as const;

// ==========================================
// MAIN DASHBOARD
// ==========================================

function PrincipalDashboard() {

  const navigate = useNavigate();

  const [activeSection, setActiveSection] =
    useState<DashboardSection>("dashboard");



  // ==========================================
  // CURRENT USER
  // ==========================================

  let currentUser = {
    username: "Principal",
    role: "Administrator",
  };

  try {

    const storedUser =
      sessionStorage.getItem("user");

    if (storedUser) {

      const user = JSON.parse(storedUser);

      currentUser = {
        username: user.username || "Principal",
        role: user.role || "Administrator",
      };

    }

  } catch {

    // Use default profile information.

  }

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {

    clearNewsCache();
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    navigate("/login", {
      replace: true,
    });

  };

  // ==========================================
  // SECTION NAVIGATION
  // ==========================================

  const handleSectionChange = (
    section: DashboardSection
  ) => {

    setActiveSection(section);


  };

  // ==========================================
  // DASHBOARD UI
  // ==========================================

  return (

    <DashboardLayout
      navigation={navigation.map(({ section, label, Icon }) => ({ id: section, label, icon: Icon }))}
      activeSection={activeSection}
      onSectionChange={handleSectionChange}
      onLogout={handleLogout}
      title={sectionDetails[activeSection].title}
      description={sectionDetails[activeSection].description}
      username={currentUser.username}
      role="Principal"
      chatbot={<SchoolChatbot role="principal" />}
    >
        {/* DASHBOARD OVERVIEW */}

        {activeSection === "dashboard" && (
          <DashboardOverview />
        )}

        {/* STAFF MANAGEMENT */}

        {activeSection === "staff" && (
          <StaffManagement />
        )}

        {/* CLASS MANAGEMENT */}

        {activeSection === "classes" && (
          <ClassManagement />
        )}

        {/* STUDENT MANAGEMENT */}

        {activeSection === "students" && (
          <StudentManagement />
        )}

        {/* STAFF CLASS ASSIGNMENT */}

        {activeSection === "staff-classes" && (
          <StaffClassManagement />
        )}

        {/* ATTENDANCE REPORTS */}

        {activeSection === "attendance" && (
          <PrincipalAttendance />
        )}

        {activeSection === "updates" && <StaffUpdates principal />}
        {activeSection === "news" && <NewsDashboard />}

    </DashboardLayout>

  );

}

export default PrincipalDashboard;