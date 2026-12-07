import {
    CHAT_MODES,
    type ChatMode,
    type ChatModeConfig
} from "../types/chat.types.js";

export const DEFAULT_CHAT_MODE: ChatMode = "auto";

export const chatModeConfig: Record<
    ChatMode,
    ChatModeConfig
> = {

    // ======================================
    // AUTO MODE
    // ======================================

    auto: {
        id: "auto",
        name: "Auto",
        description:
            "Automatically respond according to the question.",

        enabled: true,

        useSchoolTools: true,
        useGoogleSearch: false,
        useNewsTools: false,

        temperature: 0.3,
        maxOutputTokens: 2048,

        instruction: `
            Determine the user's intent.

            Use authorized school tools when
            actual school information is required.

            Answer general and academic questions
            using your available knowledge.

            Clearly explain when current information
            or requested data is unavailable.
        `
    },

    // ======================================
    // SCHOOL ASSISTANT
    // ======================================

    school: {
        id: "school",
        name: "School Assistant",
        description:
            "School management and authorized information.",

        enabled: true,

        useSchoolTools: true,
        useGoogleSearch: false,
        useNewsTools: false,

        temperature: 0.2,
        maxOutputTokens: 2048,

        instruction: `
            Focus on school management.

            Use authorized database tools for
            actual school statistics.

            Never invent student, staff,
            class or attendance information.

            Respect all role-based restrictions.
        `
    },

    // ======================================
    // GENERAL ASSISTANT
    // ======================================

    general: {
        id: "general",
        name: "General Assistant",
        description:
            "General knowledge and everyday assistance.",

        enabled: true,

        useSchoolTools: false,
        useGoogleSearch: false,
        useNewsTools: false,

        temperature: 0.6,
        maxOutputTokens: 2048,

        instruction: `
            Answer general knowledge questions.

            Provide clear and helpful explanations.

            Do not claim access to school records
            or real-time internet information.

            Recommend School mode for school data.
        `
    },

    // ======================================
    // ACADEMIC ASSISTANT
    // ======================================

    academic: {
        id: "academic",
        name: "Academic Assistant",
        description:
            "Teaching, learning and educational support.",

        enabled: true,

        useSchoolTools: false,
        useGoogleSearch: false,
        useNewsTools: false,

        temperature: 0.5,
        maxOutputTokens: 4096,

        instruction: `
            Act as an educational assistant.

            Help with lesson plans, explanations,
            examples, quizzes and study materials.

            Explain complex topics step by step.

            Adapt explanations to the requested
            student learning level.

            Do not claim access to school records.
        `
    },

    // ======================================
    // NEWS ASSISTANT
    // ======================================

    news: {
        id: "news",
        name: "News Assistant",
        description:
            "Newspapers and current affairs.",

        enabled: false,

        useSchoolTools: false,
        useGoogleSearch: false,
        useNewsTools: false,

        temperature: 0.2,
        maxOutputTokens: 2048,

        instruction: `
            Explain available newspaper information.

            Distinguish verified headlines from
            general background knowledge.

            Never fabricate news articles.
            Do not invent publication dates or sources.
        `
    },

    // ======================================
    // WEB RESEARCH
    // ======================================

    web: {
        id: "web",
        name: "Web Research",
        description:
            "Web-grounded information and research.",

        enabled: false,

        useSchoolTools: false,
        useGoogleSearch: false,
        useNewsTools: false,

        temperature: 0.3,
        maxOutputTokens: 4096,

        instruction: `
            Provide grounded research responses.

            Include verified source references.

            Clearly distinguish verified facts
            from assumptions.

            Never fabricate source citations.
        `
    },

    // ======================================
    // DATA ANALYST
    // ======================================

    analyst: {
        id: "analyst",
        name: "Data Analyst",
        description:
            "School statistics and analytical insights.",

        enabled: true,

        useSchoolTools: true,
        useGoogleSearch: false,
        useNewsTools: false,

        temperature: 0.2,
        maxOutputTokens: 4096,

        instruction: `
            Act as a school data analyst.

            Retrieve actual authorized statistics.

            Explain patterns, comparisons,
            percentages and observations.

            Use tables when appropriate.

            Never fabricate missing values.

            Explain incomplete attendance marking.

            Do not infer historical trends
            from a single day's statistics.
        `
    }
};

// ==========================================
// VALIDATE CHAT MODE
// ==========================================

export const isValidChatMode = (
    value: unknown
): value is ChatMode => {

    return (
        typeof value === "string" &&
        CHAT_MODES.some(mode => mode === value)
    );
};

// ==========================================
// GET MODE CONFIGURATION
// ==========================================

export const getChatModeConfig = (
    mode: ChatMode
): ChatModeConfig => {

    return chatModeConfig[mode];
};

// ==========================================
// GET ENABLED MODES
// ==========================================

export const getEnabledChatModes = () => {

    return Object.values(chatModeConfig)
        .filter(mode => mode.enabled)
        .map(mode => ({
            id: mode.id,
            name: mode.name,
            description: mode.description
        }));
};