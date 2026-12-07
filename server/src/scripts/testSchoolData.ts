import {
    getStudentStatistics,
    getStaffStatistics,
    getClassStatistics,
    getTodayAttendance
} from "../services/schoolDataService.js";

import pool from "../config/database.js";

async function testSchoolData() {
    try {
        console.log("\n===== STUDENT STATISTICS =====");

        console.log(await getStudentStatistics());

        console.log("\n===== STAFF STATISTICS =====");

        console.log(await getStaffStatistics());

        console.log("\n===== CLASS STATISTICS =====");

        console.log(
            JSON.stringify(
                await getClassStatistics(),
                null,
                2
            )
        );

        console.log("\n===== TODAY'S ATTENDANCE =====");

        console.log(await getTodayAttendance());

        console.log(
            "\nAll database functions executed successfully!"
        );

    } catch (error) {
        console.error("Database test failed:", error);
        process.exitCode = 1;

    } finally {
        await pool.end();
    }
}

void testSchoolData();