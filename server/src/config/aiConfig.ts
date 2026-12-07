
import "dotenv/config";

import { GoogleGenAI } from "@google/genai";

let geminiClient: GoogleGenAI | null = null;

// Get Gemini AI client

export const getGeminiClient = (): GoogleGenAI => {

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error(
            "GEMINI_API_KEY is missing in .env"
        );
    }

    if (!geminiClient) {

        geminiClient = new GoogleGenAI({
            apiKey: apiKey
        });

    }

    return geminiClient;

};

// Get configured model

export const getGeminiModel = (): string => {

    const model = process.env.GEMINI_MODEL;

    if (!model) {

        throw new Error(
            "GEMINI_MODEL is missing in .env"
        );

    }

    return model;

};
