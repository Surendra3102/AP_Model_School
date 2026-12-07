import { apiRequest } from "./api";

import type {
    ChatMode,
    ChatRequest,
    ChatResponse,
    ChatModesResponse
} from "../types/chat.types";

// ==========================================
// CHAT CONFIGURATION
// ==========================================

export const DEFAULT_CHAT_MODE: ChatMode = "auto";

export const MAX_CHAT_MESSAGE_LENGTH = 1000;

// ==========================================
// GET AVAILABLE CHATBOT MODES
// ==========================================

export const getChatModes = async (
    signal?: AbortSignal
): Promise<ChatModesResponse> => {

    return apiRequest<ChatModesResponse>(
        "/chat/modes",
        {
            method: "GET",
            signal
        }
    );
};

// ==========================================
// SEND CHAT MESSAGE
// ==========================================

export const sendChatMessage = async (
    request: ChatRequest,
    signal?: AbortSignal
): Promise<ChatResponse> => {

    // ======================================
    // MESSAGE VALIDATION
    // ======================================

    const cleanMessage = request.message.trim();

    if (!cleanMessage) {

        throw new Error(
            "Please enter a message."
        );
    }

    if (
        cleanMessage.length >
        MAX_CHAT_MESSAGE_LENGTH
    ) {

        throw new Error(
            `Message must not exceed ${MAX_CHAT_MESSAGE_LENGTH} characters.`
        );
    }

    // ======================================
    // PREPARE REQUEST BODY
    // ======================================

    const payload: ChatRequest = {
        message: cleanMessage,
        mode: request.mode ?? DEFAULT_CHAT_MODE
    };

    // ======================================
    // SEND API REQUEST
    // ======================================

    return apiRequest<ChatResponse>(
        "/chat",
        {
            method: "POST",
            body: JSON.stringify(payload),
            signal
        }
    );
};