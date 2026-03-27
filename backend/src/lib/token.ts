import jwt from "jsonwebtoken";
import { config } from "../config.js";

export type AuthPayload = {
  userId: string;
  role: "ADMIN" | "USER";
};

export function signAuthToken(payload: AuthPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "8h" });
}

export function verifyAuthToken(token: string): AuthPayload {
  return jwt.verify(token, config.jwtSecret) as AuthPayload;
}
