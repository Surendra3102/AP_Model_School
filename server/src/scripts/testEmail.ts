import dotenv from "dotenv";
import { randomInt } from "node:crypto";

import {
  sendPasswordResetOTP,
} from "../services/emailService.js";

dotenv.config();

async function testEmail() {
  try {
    const email = process.env.PRINCIPAL_EMAIL;

    if (!email) {
      throw new Error(
        "PRINCIPAL_EMAIL is missing from .env"
      );
    }

    // Generate a six-digit demonstration OTP
    const otp = randomInt(100000, 1000000)
      .toString();

    console.log("Testing Brevo email service...");

    const result = await sendPasswordResetOTP(
      email,
      otp,
      5
    );

    console.log(
      "Test OTP email accepted by Brevo!"
    );

    console.log(
      "Message ID:",
      result.messageId
    );

  } catch (error) {
    console.error("Email test failed:", error);

    process.exitCode = 1;
  }
}

testEmail();