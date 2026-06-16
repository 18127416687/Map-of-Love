import { readJsonValue, writeJsonValue } from "./supabase";

type StoredPasswords = {
  site?: string;
  admin?: string;
};

const authPasswordsKey = "auth-passwords";
const isProduction = process.env.NODE_ENV === "production";

const defaultPassword = () => (isProduction ? undefined : "1234");

export async function readPassword(target: "site" | "admin"): Promise<string | null> {
  const stored = await readJsonValue<StoredPasswords>(authPasswordsKey, {});
  const value =
    stored[target] ||
    (target === "site" ? process.env.SITE_PASSWORD : process.env.ADMIN_PASSWORD) ||
    defaultPassword();

  return value || null;
}

export async function verifyStoredPassword(target: "site" | "admin", password: string) {
  const expected = await readPassword(target);
  return Boolean(expected && expected === password.trim());
}

export async function writePassword(target: "site" | "admin", password: string) {
  const stored = await readJsonValue<StoredPasswords>(authPasswordsKey, {});
  await writeJsonValue(authPasswordsKey, {
    ...stored,
    [target]: password.trim(),
  });
}
