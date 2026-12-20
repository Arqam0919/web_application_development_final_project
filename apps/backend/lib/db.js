import mysql from "mysql2/promise";

class DatabaseConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "DatabaseConfigurationError";
    this.code = "DB_CONFIG_MISSING";
  }
}

const requiredVariables = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"];
const globalForDatabase = globalThis;

export function getPool() {
  const missingVariables = requiredVariables.filter((key) => !process.env[key]);

  if (missingVariables.length > 0) {
    throw new DatabaseConfigurationError(
      `Missing database settings: ${missingVariables.join(", ")}`
    );
  }

  const port = Number(process.env.DB_PORT || "3306");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new DatabaseConfigurationError("DB_PORT must be a valid port number.");
  }

  if (!globalForDatabase.gharShieldMySqlPool) {
    globalForDatabase.gharShieldMySqlPool = mysql.createPool({
      host: process.env.DB_HOST,
      port,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 10,
      connectTimeout: 5000
    });
  }

  return globalForDatabase.gharShieldMySqlPool;
}

export async function checkDatabaseConnection() {
  const pool = getPool();
  const connection = await pool.getConnection();

  try {
    await connection.query("SELECT 1 AS connected");
  } finally {
    connection.release();
  }
}

export { DatabaseConfigurationError };
