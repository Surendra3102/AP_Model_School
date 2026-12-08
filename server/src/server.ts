
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import healthRoutes from "./routes/healthRoutes.js";
import initDatabase from "./config/initDatabase.js";
import authRoutes from "./routes/authRoutes.js";
import staffUpdateRoutes from "./routes/staffUpdateRoutes.js";
import principalRoutes from "./routes/principalRoutes.js";
import staffRoutes from "./routes/staffRoutes.js";
import classRoutes from "./routes/classRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import staffClassRoutes from "./routes/staffClassRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";
import attendanceReportRoutes
    from "./routes/attendanceReportRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import staffAttendanceReportRoutes
    from "./routes/staffAttendanceReportRoutes.js";
import newsRoutes from "./routes/newsRoutes.js";

dotenv.config();

const app = express();

if (process.env.RENDER === "true") {
  app.set("trust proxy", 1);
}

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173"
}));

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "AP Model School API is running!"
  });
});

app.use("/api", healthRoutes);
app.use("/api", staffUpdateRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/principal", principalRoutes);
app.use("/api/staff", attendanceRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/principal/classes", classRoutes);
app.use("/api/principal/students", studentRoutes);
app.use("/api/principal/staff-classes", staffClassRoutes);
app.use(
    "/api/principal/attendance",
    attendanceReportRoutes
);
app.use("/api/chat", chatRoutes);
app.use(
    "/api/staff/attendance/reports",
    staffAttendanceReportRoutes
);
app.use("/api/news", newsRoutes);

app.use("/api", (_req, res) => {
  res.status(404).json({ success: false, message: "API endpoint not found. Check that the backend is up to date." });
});

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  try {
    await initDatabase();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Unable to start server:", error);
    process.exit(1);
  }
}

startServer();
