import assert from "node:assert/strict";

import {
    DEFAULT_CHAT_MODE,
    isValidChatMode,
    getChatModeConfig,
    getEnabledChatModes
} from "../config/chatModeConfig.js";

console.log("\nTesting chatbot modes...\n");

// Test default mode

assert.equal(DEFAULT_CHAT_MODE, "auto");

console.log("PASS: Default mode");

// Test valid modes

assert.equal(isValidChatMode("school"), true);
assert.equal(isValidChatMode("general"), true);
assert.equal(isValidChatMode("academic"), true);
assert.equal(isValidChatMode("analyst"), true);
assert.equal(isValidChatMode("news"), true);
assert.equal(isValidChatMode("web"), true);

console.log("PASS: Valid modes");

// Test invalid modes

assert.equal(isValidChatMode("admin"), false);
assert.equal(isValidChatMode("__proto__"), false);
assert.equal(isValidChatMode(""), false);
assert.equal(isValidChatMode(null), false);
assert.equal(isValidChatMode(123), false);

console.log("PASS: Invalid modes rejected");

// Test school tool access

assert.equal(
    getChatModeConfig("school").useSchoolTools,
    true
);

assert.equal(
    getChatModeConfig("general").useSchoolTools,
    false
);

assert.equal(
    getChatModeConfig("academic").useSchoolTools,
    false
);

console.log("PASS: Mode-based tool configuration");

// Test disabled modes

assert.equal(
    getChatModeConfig("news").enabled,
    false
);

assert.equal(
    getChatModeConfig("web").enabled,
    false
);

console.log("PASS: Unimplemented modes disabled");

// Test enabled modes

const enabledModes = getEnabledChatModes();

assert.equal(enabledModes.length, 5);

console.log("PASS: Enabled modes");

console.table(enabledModes);

console.log("\nAll chatbot mode tests passed!");