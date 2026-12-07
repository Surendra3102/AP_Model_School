
import {
    Type,
    type FunctionDeclaration
} from "@google/genai";

// Principal database services
import {
    getStudentStatistics,
    getStaffStatistics,
    getClassStatistics,
    getTodayAttendance
} from "./schoolDataService.js";

// Staff database services
import {
    getStaffAssignedClasses,
    getStaffStudentStatistics,
    getStaffTodayAttendance
} from "./staffDataService.js";

// ==========================================
// TYPES
// ==========================================

type SchoolRole = "principal" | "staff";

type ToolResponse = Record<string, unknown>;

// ==========================================
// PRINCIPAL FUNCTION DECLARATIONS
// ==========================================

export const schoolTools: FunctionDeclaration[] = [

    {
        name: "getStudentStatistics",
        description:
            "Get actual school-wide student counts, including total students, boys, girls and other students.",

        parameters: {
            type: Type.OBJECT,
            properties: {}
        }
    },

    {
        name: "getStaffStatistics",
        description:
            "Get the total number of registered staff members in the school.",

        parameters: {
            type: Type.OBJECT,
            properties: {}
        }
    },

    {
        name: "getClassStatistics",
        description:
            "Get all registered classes, sections and student counts for each class.",

        parameters: {
            type: Type.OBJECT,
            properties: {}
        }
    },

    {
        name: "getTodayAttendance",
        description:
            "Get today's school-wide attendance statistics, including present, absent, leave, unmarked students, attendance percentage and marking completion.",

        parameters: {
            type: Type.OBJECT,
            properties: {}
        }
    }

];

// ==========================================
// STAFF FUNCTION DECLARATIONS
// ==========================================

export const staffTools: FunctionDeclaration[] = [

    {
        name: "getStaffAssignedClasses",
        description:
            "Get classes and sections assigned to the authenticated staff member.",

        parameters: {
            type: Type.OBJECT,
            properties: {}
        }
    },

    {
        name: "getStaffStudentStatistics",
        description:
            "Get student counts and gender statistics only for the authenticated staff member's assigned classes.",

        parameters: {
            type: Type.OBJECT,
            properties: {}
        }
    },

    {
        name: "getStaffTodayAttendance",
        description:
            "Get today's attendance statistics only for the authenticated staff member's assigned classes.",

        parameters: {
            type: Type.OBJECT,
            properties: {}
        }
    }

];

// ==========================================
// EXECUTE PRINCIPAL DATABASE FUNCTIONS
// ==========================================

export const executeSchoolTool = async (
    functionName: string,
    role: SchoolRole
): Promise<ToolResponse> => {

    // Verify principal permission
    if (role !== "principal") {
        return {
            success: false,
            error: "Access denied. Principal permission required."
        };
    }

    switch (functionName) {

        // Student statistics
        case "getStudentStatistics":
            return {
                success: true,
                data: await getStudentStatistics()
            };

        // Staff statistics
        case "getStaffStatistics":
            return {
                success: true,
                data: await getStaffStatistics()
            };

        // Class statistics
        case "getClassStatistics":
            return {
                success: true,
                data: await getClassStatistics()
            };

        // School attendance
        case "getTodayAttendance":
            return {
                success: true,
                data: await getTodayAttendance()
            };

        // Unsupported function
        default:
            return {
                success: false,
                error: "Unknown or unsupported principal function."
            };
    }
};

// ==========================================
// EXECUTE STAFF DATABASE FUNCTIONS
// ==========================================

export const executeStaffTool = async (
    functionName: string,
    role: SchoolRole,
    userId: number
): Promise<ToolResponse> => {

    // Verify staff permission
    if (role !== "staff") {
        return {
            success: false,
            error: "Access denied. Staff permission required."
        };
    }

    // Validate authenticated user ID
    if (
        !Number.isSafeInteger(userId) ||
        userId <= 0
    ) {
        return {
            success: false,
            error: "Invalid authenticated user ID."
        };
    }

    switch (functionName) {

        // Assigned classes
        case "getStaffAssignedClasses":
            return {
                success: true,
                data: await getStaffAssignedClasses(userId)
            };

        // Assigned student statistics
        case "getStaffStudentStatistics":
            return {
                success: true,
                data: await getStaffStudentStatistics(userId)
            };

        // Assigned class attendance
        case "getStaffTodayAttendance":
            return {
                success: true,
                data: await getStaffTodayAttendance(userId)
            };

        // Unsupported function
        default:
            return {
                success: false,
                error: "Unknown or unauthorized staff function."
            };
    }
};
