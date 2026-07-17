import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";

const shouldUseLocalFileStorage = process.env.MAP_OF_US_STORAGE_MODE === "local";

export const isMysqlConfigured =
  !shouldUseLocalFileStorage &&
  Boolean(
    process.env.DATABASE_URL ||
      (process.env.MYSQL_HOST && process.env.MYSQL_USER && process.env.MYSQL_DATABASE),
  );

export const shouldRequirePersistentStorage = !shouldUseLocalFileStorage;

let pool: Pool | null = null;

export function getMysqlPool() {
  if (!isMysqlConfigured) return null;
  if (pool) return pool;

  pool = process.env.DATABASE_URL
    ? mysql.createPool(process.env.DATABASE_URL)
    : mysql.createPool({
        host: process.env.MYSQL_HOST,
        port: Number(process.env.MYSQL_PORT || 3306),
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD,
        database: process.env.MYSQL_DATABASE,
        waitForConnections: true,
        connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 10),
        charset: "utf8mb4",
      });

  return pool;
}

export function assertWritableStorageConfigured() {
  if (shouldRequirePersistentStorage && !isMysqlConfigured) {
    throw new Error("MySQL is required for write operations in production.");
  }
}

export async function readJsonValue<T>(key: string, fallback: T): Promise<T> {
  const mysqlPool = getMysqlPool();
  if (!mysqlPool) return fallback;

  const [rows] = await mysqlPool.execute<RowDataPacket[]>(
    "select `value` from app_kv where `key` = ? limit 1",
    [key],
  );
  const value = rows[0]?.value;

  if (value == null) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  return value as T;
}

export async function writeJsonValue<T>(key: string, value: T): Promise<T> {
  const mysqlPool = getMysqlPool();
  if (!mysqlPool) return value;

  await mysqlPool.execute(
    `
      insert into app_kv (\`key\`, \`value\`, updated_at)
      values (?, ?, current_timestamp)
      on duplicate key update
        \`value\` = values(\`value\`),
        updated_at = current_timestamp
    `,
    [key, JSON.stringify(value ?? null)],
  );

  return value;
}
