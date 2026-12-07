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

export type ChatRole = "principal" | "staff";

export interface ChatRequest {
    message: string;
    mode?: ChatMode;
}

export interface ChatResponse {
    success: boolean;
    message: string;
    reply: string;
    role: ChatRole;
    mode: ChatMode;
    timestamp: string;
}

export interface ChatModeConfig {
    id: ChatMode;
    name: string;
    description: string;
    enabled: boolean;
    useSchoolTools: boolean;
    useGoogleSearch: boolean;
    useNewsTools: boolean;
    temperature: number;
    maxOutputTokens: number;
    instruction: string;
}