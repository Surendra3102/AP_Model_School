export function getPasswordRequirements(
  password: string
) {
  return [
    {
      label: "At least 12 characters",
      valid: password.length >= 12,
    },
    {
      label: "One uppercase letter",
      valid: /[A-Z]/.test(password),
    },
    {
      label: "One lowercase letter",
      valid: /[a-z]/.test(password),
    },
    {
      label: "One number",
      valid: /[0-9]/.test(password),
    },
    {
      label: "One special character",
      valid: /[^A-Za-z0-9\s]/.test(password),
    },
    {
      label: "Maximum 72 UTF-8 bytes",
      valid:
        new TextEncoder().encode(password).length <= 72,
    },
  ];
}

export function isStrongPassword(
  password: string
): boolean {
  return getPasswordRequirements(password)
    .every((requirement) => requirement.valid);
}