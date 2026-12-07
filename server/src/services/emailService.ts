import {
  emailConfig,
  validateEmailConfig,
} from "../config/emailConfig.js";

// ==========================================
// EMAIL INTERFACES
// ==========================================

interface SendEmailOptions {
  to: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}

interface BrevoResponse {
  messageId?: string;
  message?: string;
  code?: string;
}

// ==========================================
// GENERIC EMAIL FUNCTION
// ==========================================

export async function sendEmail(
  options: SendEmailOptions
): Promise<BrevoResponse> {

  validateEmailConfig();

  const response = await fetch(
    emailConfig.apiUrl,
    {
      method: "POST",

      headers: {
        accept: "application/json",
        "api-key": emailConfig.apiKey,
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        sender: {
          name: emailConfig.senderName,
          email: emailConfig.senderEmail,
        },

        to: [
          {
            email: options.to,
          },
        ],

        subject: options.subject,
        htmlContent: options.htmlContent,
        textContent: options.textContent,
      }),

      signal: AbortSignal.timeout(15000),
    }
  );

  const data = (await response
    .json()
    .catch(() => ({}))) as BrevoResponse;

  if (!response.ok) {
    throw new Error(
      `Brevo email request failed: HTTP ${response.status}`
    );
  }

  return data;
}

// ==========================================
// PASSWORD RESET OTP EMAIL
// ==========================================

export async function sendPasswordResetOTP(
  email: string,
  otp: string,
  expiryMinutes: number = 5
): Promise<BrevoResponse> {

  // Prevent unexpected HTML content in OTP
  if (!/^\d{6}$/.test(otp)) {
    throw new Error("Invalid OTP format");
  }

  if (
    !Number.isInteger(expiryMinutes) ||
    expiryMinutes < 1 ||
    expiryMinutes > 30
  ) {
    throw new Error("Invalid OTP expiry");
  }

  const subject =
    "Password Reset Verification - AP Model School";

  const textContent = `
AP Model School

Password Reset Verification

Dear Principal,

We received a request to reset your
School Management Portal password.

Your verification code is: ${otp}

This code expires in ${expiryMinutes} minutes.

Do not share this code with anyone.

If you did not request a password reset,
you can ignore this email.

AP Model School Management System
  `;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  />
</head>

<body style="
  margin:0;
  padding:24px 12px;
  background-color:#f5eddf;
  font-family:Arial,sans-serif;
  color:#38251c;
">

  <div style="
    max-width:560px;
    margin:0 auto;
    background-color:#ffffff;
    border-radius:12px;
    overflow:hidden;
    border:1px solid #e5d9c8;
  ">

    <div style="
      background-color:#603b25;
      padding:30px 20px;
      text-align:center;
    ">

      <h1 style="
        color:#e8b83f;
        font-size:26px;
        margin:0 0 8px;
      ">
        AP MODEL SCHOOL
      </h1>

      <p style="
        color:#ffffff;
        margin:0;
        font-size:14px;
      ">
        School Management Portal
      </p>

    </div>

    <div style="padding:32px 24px;">

      <h2 style="
        color:#603b25;
        margin-top:0;
        font-size:23px;
      ">
        Password Reset Verification
      </h2>

      <p>Dear Principal,</p>

      <p style="line-height:1.7;">
        We received a request to reset your
        School Management Portal password.
        Use the verification code below
        to continue.
      </p>

      <div style="
        background-color:#f5eddf;
        border:1px solid #e8b83f;
        border-radius:10px;
        text-align:center;
        padding:24px 12px;
        margin:25px 0;
      ">

        <p style="
          margin:0 0 12px;
          color:#795033;
          font-size:13px;
        ">
          YOUR VERIFICATION CODE
        </p>

        <div style="
          font-size:36px;
          font-weight:bold;
          letter-spacing:8px;
          color:#603b25;
        ">
          ${otp}
        </div>

        <p style="
          margin:15px 0 0;
          font-size:13px;
          color:#795033;
        ">
          Valid for ${expiryMinutes} minutes
        </p>

      </div>

      <div style="
        background-color:#fff8e6;
        border-left:4px solid #e8b83f;
        padding:15px;
        font-size:13px;
        line-height:1.6;
      ">
        <strong>Security reminder:</strong>
        Never share this verification code
        with anyone.
      </div>

      <p style="
        line-height:1.7;
        font-size:14px;
        margin-top:24px;
      ">
        If you did not request a password reset,
        you can safely ignore this email.
      </p>

      <p style="margin-bottom:0;">
        Regards,<br />
        <strong>AP Model School</strong>
      </p>

    </div>

    <div style="
      background-color:#38251c;
      color:#f5eddf;
      padding:20px;
      text-align:center;
      font-size:12px;
      line-height:1.6;
    ">
      AP Model School Management System
      <br />
      This is an automated email.
      Please do not reply.
    </div>

  </div>

</body>
</html>
  `;

  return sendEmail({
    to: email,
    subject,
    htmlContent,
    textContent,
  });
}