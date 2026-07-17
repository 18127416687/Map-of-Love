import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { type RowDataPacket } from "mysql2/promise";
import { getMysqlPool } from "./mysql";

const scrypt = promisify(scryptCallback);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("base64url");
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${hash.toString("base64url")}`;
}

async function verifyPasswordHash(storedHash: string, password: string) {
  const [algorithm, salt, hashValue] = storedHash.split(":");
  if (algorithm !== "scrypt" || !salt || !hashValue) return false;

  const expected = Buffer.from(hashValue, "base64url");
  const actual = (await scrypt(password, salt, expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function readPasswordHash(target: "site" | "admin") {
  const mysqlPool = getMysqlPool();
  if (!mysqlPool) return null;

  const [rows] = await mysqlPool.execute<(RowDataPacket & { password_hash?: string })[]>(
    "select password_hash from auth_passwords where role = ? limit 1",
    [target],
  );
  return rows[0]?.password_hash ?? null;
}

function verifyEnvPassword(target: "site" | "admin", password: string) {
  const expected = target === "site" ? process.env.SITE_PASSWORD : process.env.ADMIN_PASSWORD;
  if (!expected) return false;

  const left = Buffer.from(password);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function verifyStoredPassword(target: "site" | "admin", password: string) {
  const trimmed = password.trim();
  const storedHash = await readPasswordHash(target);
  if (storedHash) return verifyPasswordHash(storedHash, trimmed);

  return verifyEnvPassword(target, trimmed);
}

export async function writePassword(target: "site" | "admin", password: string) {
  const mysqlPool = getMysqlPool();
  if (!mysqlPool) throw new Error("MySQL is required to save passwords.");

  await mysqlPool.execute(
    `
      insert into auth_passwords (role, password_hash, updated_at)
      values (?, ?, current_timestamp)
      on duplicate key update
        password_hash = values(password_hash),
        updated_at = current_timestamp
    `,
    [target, await hashPassword(password.trim())],
  );
}
