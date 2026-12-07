import { Router } from "express";

import { rateLimit } from "express-rate-limit";

import {
    authenticateToken,
    authorizeRole,
    type AuthRequest
} from "../middleware/authMiddleware.js";

import {
    sendMessage,
    getChatModes
} from "../controllers/chatController.js";

const router = Router();

// ==========================================
// AUTHENTICATION AND AUTHORIZATION
// ==========================================

router.use(
    authenticateToken,
    authorizeRole("principal", "staff")
);

// ==========================================
// CHAT MESSAGE RATE LIMITER
// ==========================================

const chatLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 10,

    standardHeaders: true,

    legacyHeaders: false,

    keyGenerator: (req) => {

        const authReq = req as AuthRequest;

        return String(authReq.user!.id);
    },

    message: {
        success: false,
        message:
            "Too many requests. Please try again later."
    }
});

// ==========================================
// CHAT MODES RATE LIMITER
// ==========================================

const modesLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 30,

    standardHeaders: true,

    legacyHeaders: false,

    keyGenerator: (req) => {

        const authReq = req as AuthRequest;

        return String(authReq.user!.id);
    },

    message: {
        success: false,
        message:
            "Too many requests. Please try again later."
    }
});

// ==========================================
// GET AVAILABLE CHAT MODES
// ==========================================

router.get(
    "/modes",
    modesLimiter,
    getChatModes
);

// ==========================================
// GENERATE AI RESPONSE
// ==========================================

router.post(
    "/",
    chatLimiter,
    sendMessage
);

export default router;