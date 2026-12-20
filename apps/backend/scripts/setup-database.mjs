import { config } from "dotenv";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getPool } from "../lib/db.js";

config({ path: fileURLToPath(new URL("../.env.local", import.meta.url)) });

let pool;

async function ensurePaymentColumns(database) {
  const [columns] = await database.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'annual_payments'`
  );
  const existing = new Set(columns.map((column) => column.COLUMN_NAME));
  const additions = [
    ["application_id", "CHAR(36) NULL AFTER policy_id"],
    ["issued_policy_id", "CHAR(36) NULL AFTER policy_id"],
    ["reviewed_by", "CHAR(36) NULL AFTER paid_at"],
    ["reviewed_at", "TIMESTAMP NULL AFTER reviewed_by"],
    ["admin_note", "VARCHAR(1000) NULL AFTER reviewed_at"]
  ];

  for (const [name, definition] of additions) {
    if (!existing.has(name)) {
      await database.query(`ALTER TABLE annual_payments ADD COLUMN ${name} ${definition}`);
    }
  }

  await database.query(
    `ALTER TABLE annual_payments
     MODIFY COLUMN status ENUM('pending', 'paid', 'overdue', 'cancelled', 'rejected')
     NOT NULL DEFAULT 'pending'`
  );

  const [indexes] = await database.query(
    `SELECT INDEX_NAME FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'annual_payments'`
  );
  if (!indexes.some((index) => index.INDEX_NAME === "uq_payments_application")) {
    await database.query(
      "ALTER TABLE annual_payments ADD UNIQUE INDEX uq_payments_application (application_id)"
    );
  }
  if (!indexes.some((index) => index.INDEX_NAME === "uq_payments_issued_policy_due")) {
    await database.query(
      "ALTER TABLE annual_payments ADD UNIQUE INDEX uq_payments_issued_policy_due (issued_policy_id, due_at)"
    );
  }

  const [constraints] = await database.query(
    `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'annual_payments'`
  );
  const existingConstraints = new Set(constraints.map((constraint) => constraint.CONSTRAINT_NAME));
  const foreignKeys = [
    ["fk_annual_payments_application", "FOREIGN KEY (application_id) REFERENCES insurance_applications(id) ON DELETE RESTRICT"],
    ["fk_annual_payments_issued_policy", "FOREIGN KEY (issued_policy_id) REFERENCES issued_policies(id) ON DELETE RESTRICT"],
    ["fk_annual_payments_reviewer", "FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE RESTRICT"]
  ];
  for (const [name, definition] of foreignKeys) {
    if (!existingConstraints.has(name)) {
      await database.query(`ALTER TABLE annual_payments ADD CONSTRAINT ${name} ${definition}`);
    }
  }
  await database.query(
    `ALTER TABLE issued_policies
     MODIFY COLUMN status ENUM('active', 'scheduled', 'expired', 'cancelled')
     NOT NULL DEFAULT 'active'`
  );
}

try {
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  const statements = schema
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
  pool = getPool();

  for (const statement of statements) {
    await pool.query(statement);
  }
  await ensurePaymentColumns(pool);
  console.log("GharShield database schema is ready.");
} catch (error) {
  console.error(`Database setup failed (${error.code || "unknown error"}).`);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end();
}
