// ==========================================
// CHATBOT MODES
// ==========================================

export const CHAT_MODES = [
    "auto",
    "school",
    "general",
    "academic",
    "news",
    "web",
    "analyst"
] as const;

export type ChatMode = typeof CHAT_MODES[number];

// ==========================================
// AUTHENTICATED USER ROLE
// ==========================================

export type ChatRole = "principal" | "staff";

// ==========================================
// MESSAGE ROLE
// ==========================================

export type ChatMessageRole = "user" | "assistant";

// ==========================================
// CHAT MESSAGE
// ==========================================

export interface ChatMessage {
    id: string;
    role: ChatMessageRole;
    content: string;
    timestamp: string;
    mode?: ChatMode;
}

// ==========================================
// CHAT MODE INFORMATION
// ==========================================

export interface ChatModeInfo {
    id: ChatMode;
    name: string;
    description: string;
}

// ==========================================
// CHAT MODES API RESPONSE
// ==========================================

export interface ChatModesResponse {
    success: boolean;
    defaultMode: ChatMode;
    modes: ChatModeInfo[];
}

// ==========================================
// SEND MESSAGE REQUEST
// ==========================================

export interface ChatRequest {
    message: string;
    mode?: ChatMode;
}

// ==========================================
// SEND MESSAGE RESPONSE
// ==========================================

export interface ChatResponse {
    success: boolean;
    message: string;
    reply: string;
    role: ChatRole;
    mode: ChatMode;
    timestamp: string;
}

// ==========================================
// CHATBOT COMPONENT PROPS
// ==========================================

export interface SchoolChatbotProps {
    role: ChatRole;
}