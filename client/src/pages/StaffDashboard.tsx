import { useState } from "react";
import { Users, CalendarCheck, UserRound, LayoutDashboard, School, Newspaper } from "lucide-react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/layout/DashboardLayout";
import StaffAttendance from "../components/staffAttendance";
import SchoolChatbot from "../components/SchoolChatbot";
import StaffMyClasses from "../components/StaffMyClasses";
import StaffMyStudents from "../components/StaffMyStudents";
import StaffProfile from "../components/StaffProfile";
import StaffUpdates from "../components/StaffUpdates";
import StaffDashboardOverview from "../components/StaffDashboardOverview";

import NewsDashboard from "../components/news/NewsDashboard";
import { clearNewsCache } from "../services/newsCacheService";

type DashboardSection = "dashboard" | "classes" | "students" | "attendance" | "profile" | "news";

const sections = [
  { id: "dashboard", title: "Dashboard", description: "Monitor your classes, students and attendance.", icon: LayoutDashboard },
  { id: "classes", title: "My Classes", description: "View your assigned classes.", icon: School },
  { id: "students", title: "My Students", description: "View students in your assigned classes.", icon: Users },
  { id: "attendance", title: "Attendance", description: "Manage daily student attendance.", icon: CalendarCheck },
  { id: "profile", title: "My Profile", description: "View your personal and professional information.", icon: UserRound },
  { id: "news", title: "News & Current Affairs", description: "Explore daily and historical newspaper articles.", icon: Newspaper },
] as const;

function getUsername(): string {
  try {
    const user = JSON.parse(sessionStorage.getItem("user") || "null");
    return typeof user?.username === "string" && user.username.trim() ? user.username : "Staff";
  } catch {
    return "Staff";
  }
}

export default function StaffDashboard() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState<DashboardSection>("dashboard");

  const [selectedClassId, setSelectedClassId] = useState<number | undefined>();
  const [username] = useState(getUsername);
  const currentSection = sections.find(section => section.id === activeSection) ?? sections[0];

  const handleSectionChange = (section: DashboardSection) => {
    if (section === "students") setSelectedClassId(undefined);
    setActiveSection(section);

  };

  const handleViewStudents = (classId: number) => {
    setSelectedClassId(classId);
    setActiveSection("students");

  };

  const handleLogout = () => {
    clearNewsCache();
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <DashboardLayout
      navigation={sections.map(({ id, title, icon }) => ({ id, label: title, icon }))}
      activeSection={activeSection}
      onSectionChange={handleSectionChange}
      onLogout={handleLogout}
      title={currentSection.title}
      description={currentSection.description}
      username={username}
      role="Staff"
      chatbot={<SchoolChatbot role="staff" />}
    >
        {activeSection === "dashboard" && (
          <>
            <StaffUpdates />
            <StaffDashboardOverview />
          </>
        )}
        {activeSection === "classes" && <StaffMyClasses onViewStudents={handleViewStudents} />}
        {activeSection === "students" && <StaffMyStudents key={selectedClassId ?? "default"} initialClassId={selectedClassId} />}
        {activeSection === "attendance" && <StaffAttendance />}
        {activeSection === "profile" && <StaffProfile />}
        {activeSection === "news" && <NewsDashboard />}
    </DashboardLayout>
  );
}
