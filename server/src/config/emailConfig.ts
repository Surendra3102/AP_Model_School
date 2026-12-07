import dotenv from "dotenv";

dotenv.config();

export const emailConfig = {
  apiUrl: "https://api.brevo.com/v3/smtp/email",

  apiKey: process.env.BREVO_API_KEY || "",

  senderEmail:
    process.env.BREVO_SENDER_EMAIL || "",

  senderName:
    process.env.BREVO_SENDER_NAME ||
    "AP Model School",
};

export function validateEmailConfig(): void {
  if (!emailConfig.apiKey) {
    throw new Error(
      "BREVO_API_KEY is missing from .env"
    );
  }

  if (!emailConfig.senderEmail) {
    throw new Error(
      "BREVO_SENDER_EMAIL is missing from .env"
    );
  }
}