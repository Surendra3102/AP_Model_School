import type { Response } from "express";

import type {
    AuthRequest
} from "../middleware/authMiddleware.js";

import {
    generateAIResponse
} from "../services/aiService.js";

import {
    DEFAULT_CHAT_MODE,
    isValidChatMode,
    getChatModeConfig,
    getEnabledChatModes
} from "../config/chatModeConfig.js";

import type {
    ChatResponse
} from "../types/chat.types.js";

// ==========================================
// GET AVAILABLE CHAT MODES
// ==========================================

export const getChatModes = (
    req: AuthRequest,
    res: Response
) => {

    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: "Authentication required."
        });
    }

    if (
        req.user.role !== "principal" &&
        req.user.role !== "staff"
    ) {
        return res.status(403).json({
            success: false,
            message: "Access denied."
        });
    }

    return res.status(200).json({
        success: true,
        defaultMode: DEFAULT_CHAT_MODE,
        modes: getEnabledChatModes()
    });
};

// ==========================================
// SEND MESSAGE
// ==========================================

export const sendMessage = async (
    req: AuthRequest,
    res: Response
) => {

    try {

        // ==================================
        // AUTHENTICATION
        // ==================================

        if (!req.user) {

            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const role = req.user.role;
        const userId = req.user.id;

        // ==================================
        // ROLE VALIDATION
        // ==================================

        if (
            role !== "principal" &&
            role !== "staff"
        ) {

            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        // ==================================
        // REQUEST BODY VALIDATION
        // ==================================

        if (
            !req.body ||
            typeof req.body !== "object" ||
            Array.isArray(req.body)
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid request body."
            });
        }

        const {
            message,
            mode = DEFAULT_CHAT_MODE
        } = req.body;

        // ==================================
        // MESSAGE VALIDATION
        // ==================================

        if (
            typeof message !== "string" ||
            message.trim().length === 0
        ) {

            return res.status(400).json({
                success: false,
                message: "A valid message is required."
            });
        }

        const cleanMessage = message.trim();

        if (cleanMessage.length > 1000) {

            return res.status(400).json({
                success: false,
                message:
                    "Message must not exceed 1000 characters."
            });
        }

        // ==================================
        // CHAT MODE VALIDATION
        // ==================================

        if (!isValidChatMode(mode)) {

            return res.status(400).json({
                success: false,
                code: "INVALID_CHAT_MODE",
                message: "Invalid chatbot mode."
            });
        }

        const modeConfig = getChatModeConfig(mode);

        // ==================================
        // MODE AVAILABILITY
        // ==================================

        if (!modeConfig.enabled) {

            return res.status(400).json({
                success: false,
                code: "CHAT_MODE_UNAVAILABLE",
                message:
                    "The selected chatbot mode is currently unavailable."
            });
        }

        // ==================================
        // GENERATE AI RESPONSE
        // ==================================

        const reply = await generateAIResponse(
            cleanMessage,
            role,
            userId,
            mode
        );

        // ==================================
        // SUCCESS RESPONSE
        // ==================================

        const response: ChatResponse = {
            success: true,
            message: "AI response generated successfully.",
            reply,
            role,
            mode,
            timestamp: new Date().toISOString()
        };

        return res.status(200).json(response);

    } catch (error) {

        console.error(
            "Chatbot error:",
            error instanceof Error
                ? error.name
                : "Unknown error"
        );

        const status =
            typeof error === "object" &&
            error !== null &&
            "status" in error
                ? Number(error.status)
                : 0;

        // ==================================
        // GEMINI RATE LIMIT
        // ==================================

        if (status === 429) {

            return res.status(429).json({
                success: false,
                message:
                    "AI usage limit reached. Try again later."
            });
        }

        // ==================================
        // SERVICE UNAVAILABLE
        // ==================================

        return res.status(503).json({
            success: false,
            message:
                "AI assistant is temporarily unavailable."
        });
    }
};