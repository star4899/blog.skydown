import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);

export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const csrfToken = (token: string) => digest(`csrf:${token}`);
export const matchesSecret = (value: string, expected?: string) =>
  Boolean(
    expected &&
    timingSafeEqual(Buffer.from(digest(value)), Buffer.from(digest(expected))),
  );

export const isSameOrigin = (request: Request, origin: string) =>
  request.headers.get("origin") === origin;

export const hashPassword = async (password: string) => {
  const salt = randomBytes(16).toString("hex");
  const result = (await derive(password, salt, 64)) as Buffer;
  return `${salt}:${result.toString("hex")}`;
};

export const verifyPassword = async (password: string, encoded: string) => {
  const [salt, expected] = encoded.split(":");
  if (!salt || !expected) return false;
  const result = (await derive(password, salt, 64)) as Buffer;
  return matchesSecret(result.toString("hex"), expected);
};
