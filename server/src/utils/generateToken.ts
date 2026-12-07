import jwt, { type SignOptions } from "jsonwebtoken";

interface TokenPayload {
  id: number;
  username: string;
  role: string;
  tokenVersion: number;
}

const generateToken = (
  payload: TokenPayload
): string => {

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error(
      "JWT_SECRET is missing from environment variables"
    );
  }

  const expiresIn = (
    process.env.JWT_EXPIRES_IN || "1d"
  ) as SignOptions["expiresIn"];

  return jwt.sign(payload, secret, {
    expiresIn,
    algorithm: "HS256",
  });
};

export default generateToken;