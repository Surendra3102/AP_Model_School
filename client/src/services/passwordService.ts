import { API_URL } from "./api";

const AUTH_API = `${API_URL}/auth`;

interface PasswordResponse {
  success: boolean;
  message: string;
  resetToken?: string;
}

async function postRequest(
  endpoint: string,
  body: Record<string, string>
): Promise<PasswordResponse> {
  const response = await fetch(
    `${AUTH_API}/${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    }
  );

  const data: PasswordResponse = await response
    .json()
    .catch(() => ({
      success: false,
      message: "Invalid response from server.",
    }));

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "Something went wrong."
    );
  }

  return data;
}

// Request OTP
export function requestPasswordOTP(email: string) {
  return postRequest("forgot-password", {
    email,
  });
}

// Verify OTP
export function verifyPasswordOTP(
  email: string,
  otp: string
) {
  return postRequest("verify-otp", {
    email,
    otp,
  });
}

// Reset password
export function resetPrincipalPassword(
  email: string,
  resetToken: string,
  newPassword: string,
  confirmPassword: string
) {
  return postRequest("reset-password", {
    email,
    resetToken,
    newPassword,
    confirmPassword,
  });
}
