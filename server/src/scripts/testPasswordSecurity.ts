import assert from "node:assert/strict";

import {
  generateOTP,
  hashOTP,
  verifyOTP,
  getOTPExpiry,
  generateResetToken,
  hashResetToken,
  getResetTokenExpiry,
} from "../utils/generateOTP.js";

import {
  validatePassword,
} from "../utils/passwordValidator.js";

function testPasswordSecurity() {
  try {
    const userId = 1;

    // Test OTP generation
    const otp = generateOTP();

    assert.match(otp, /^\d{6}$/);

    console.log("PASS: OTP generation");

    // Test OTP hashing
    const otpHash = hashOTP(otp, userId);

    assert.equal(otpHash.length, 64);
    assert.notEqual(otp, otpHash);

    console.log("PASS: OTP hashing");

    // Test correct OTP
    assert.equal(
      verifyOTP(otp, otpHash, userId),
      true
    );

    console.log("PASS: Correct OTP verification");

    // Test incorrect OTP
    const wrongOTP =
      otp === "111111" ? "222222" : "111111";

    assert.equal(
      verifyOTP(wrongOTP, otpHash, userId),
      false
    );

    console.log("PASS: Incorrect OTP rejected");

    // Test different user
    assert.equal(
      verifyOTP(otp, otpHash, 2),
      false
    );

    console.log("PASS: Different user rejected");

    // Test invalid OTP format
    assert.equal(
      verifyOTP("abc123", otpHash, userId),
      false
    );

    console.log("PASS: Invalid OTP rejected");

    // Test OTP expiration
    assert.ok(
      getOTPExpiry().getTime() > Date.now()
    );

    console.log("PASS: OTP expiration");

    // Test reset token
    const resetToken = generateResetToken();

    assert.match(resetToken, /^[a-f0-9]{64}$/);

    console.log("PASS: Reset token generation");

    // Test reset token hash
    const resetTokenHash =
      hashResetToken(resetToken);

    assert.equal(resetTokenHash.length, 64);

    assert.notEqual(
      resetToken,
      resetTokenHash
    );

    console.log("PASS: Reset token hashing");

    // Test reset token expiration
    assert.ok(
      getResetTokenExpiry().getTime() >
      Date.now()
    );

    console.log("PASS: Reset token expiration");

    // Test valid password
    assert.equal(
      validatePassword("School@2026Admin").isValid,
      true
    );

    console.log("PASS: Valid password accepted");

    // Test weak password
    assert.equal(
      validatePassword("admin123").isValid,
      false
    );

    console.log("PASS: Weak password rejected");

    // Test oversized password
    assert.equal(
      validatePassword(
        "Admin@123" + "a".repeat(80)
      ).isValid,
      false
    );

    console.log("PASS: Oversized password rejected");

    // Test invalid data type
    assert.equal(
      validatePassword(123456).isValid,
      false
    );

    console.log("PASS: Invalid password type rejected");

    console.log(
      "\nAll password security utility tests passed!"
    );

  } catch (error) {
    console.error(
      "Security utility test failed:",
      error
    );

    process.exitCode = 1;
  }
}

testPasswordSecurity();