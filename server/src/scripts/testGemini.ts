
import {
    getGeminiClient,
    getGeminiModel
} from "../config/aiConfig.js";

async function testGemini() {

    try {

        console.log("Connecting to Gemini AI...");

        const ai = getGeminiClient();

        const response = await ai.models.generateContent({

            model: getGeminiModel(),

            contents:
                "Explain the importance of student attendance in three sentences."

        });

        console.log("\nGemini API connected successfully!");

        console.log("\nAI Response:");

        console.log(response.text);

    } catch (error) {

        console.error(
            "Gemini connection failed:",
            error instanceof Error
                ? error.message
                : "Unknown error"
        );

        process.exitCode = 1;

    }

}

void testGemini();
