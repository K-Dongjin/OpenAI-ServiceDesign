import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const defaultDbPath = path.resolve(process.cwd(), "data", "app.sqlite");
const dbPath = process.env.BE_DB_PATH || defaultDbPath;

mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    workplace TEXT NOT NULL,
    hourly_wage INTEGER NOT NULL,
    minimum_wage INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    pay_day INTEGER NOT NULL,
    weekly_days INTEGER NOT NULL,
    daily_hours REAL NOT NULL,
    contract_status TEXT NOT NULL,
    weekly_included INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS work_logs (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    date TEXT NOT NULL,
    clock_in TEXT NOT NULL,
    clock_out TEXT NOT NULL,
    break_minutes INTEGER NOT NULL,
    memo TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    job_id TEXT,
    role TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_jobs_updated_at ON jobs(updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_work_logs_job_date ON work_logs(job_id, date DESC);
  CREATE INDEX IF NOT EXISTS idx_messages_job_created_at ON messages(job_id, created_at ASC);
`);

function createId(prefix) {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function now() {
  return new Date().toISOString();
}

function toJob(row) {
  if (!row) return null;
  return {
    id: row.id,
    workplace: row.workplace,
    hourlyWage: row.hourly_wage,
    minimumWage: row.minimum_wage,
    startDate: row.start_date,
    payDay: row.pay_day,
    weeklyDays: row.weekly_days,
    dailyHours: row.daily_hours,
    contractStatus: row.contract_status,
    weeklyIncluded: Boolean(row.weekly_included),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toWorkLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    jobId: row.job_id,
    date: row.date,
    clockIn: row.clock_in,
    clockOut: row.clock_out,
    breakMinutes: row.break_minutes,
    memo: row.memo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    jobId: row.job_id,
    role: row.role,
    text: row.text,
    createdAt: row.created_at,
  };
}

const listJobsStmt = db.prepare(`
  SELECT *
  FROM jobs
  ORDER BY datetime(updated_at) DESC, datetime(created_at) DESC
`);

const getJobStmt = db.prepare(`
  SELECT *
  FROM jobs
  WHERE id = ?
`);

const createJobStmt = db.prepare(`
  INSERT INTO jobs (
    id, workplace, hourly_wage, minimum_wage, start_date, pay_day, weekly_days, daily_hours,
    contract_status, weekly_included, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const updateJobStmt = db.prepare(`
  UPDATE jobs
  SET workplace = ?, hourly_wage = ?, minimum_wage = ?, start_date = ?, pay_day = ?, weekly_days = ?,
      daily_hours = ?, contract_status = ?, weekly_included = ?, updated_at = ?
  WHERE id = ?
`);

const deleteJobStmt = db.prepare(`
  DELETE FROM jobs
  WHERE id = ?
`);

const listWorkLogsStmt = db.prepare(`
  SELECT *
  FROM work_logs
  WHERE job_id = ? AND (? IS NULL OR date LIKE ?)
  ORDER BY date DESC, datetime(created_at) DESC
`);

const getWorkLogStmt = db.prepare(`
  SELECT *
  FROM work_logs
  WHERE id = ?
`);

const createWorkLogStmt = db.prepare(`
  INSERT INTO work_logs (
    id, job_id, date, clock_in, clock_out, break_minutes, memo, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const updateWorkLogStmt = db.prepare(`
  UPDATE work_logs
  SET date = ?, clock_in = ?, clock_out = ?, break_minutes = ?, memo = ?, updated_at = ?
  WHERE id = ?
`);

const deleteWorkLogStmt = db.prepare(`
  DELETE FROM work_logs
  WHERE id = ?
`);

const insertMessageStmt = db.prepare(`
  INSERT INTO messages (id, job_id, role, text, created_at)
  VALUES (?, ?, ?, ?, ?)
`);

const listMessagesStmt = db.prepare(`
  SELECT *
  FROM messages
  WHERE (? IS NULL OR job_id = ?)
  ORDER BY datetime(created_at) DESC
  LIMIT ?
`);

const deleteMessagesByJobStmt = db.prepare(`
  DELETE FROM messages
  WHERE job_id = ?
`);

const deleteMessagesWithoutJobStmt = db.prepare(`
  DELETE FROM messages
  WHERE job_id IS NULL
`);

const deleteAllMessagesStmt = db.prepare(`
  DELETE FROM messages
`);

export function listJobs() {
  return listJobsStmt.all().map(toJob);
}

export function getJob(jobId) {
  return toJob(getJobStmt.get(jobId));
}

export function createJob(data) {
  const createdAt = now();
  const job = {
    id: createId("job"),
    ...data,
    createdAt,
    updatedAt: createdAt,
  };

  createJobStmt.run(
    job.id,
    job.workplace,
    job.hourlyWage,
    job.minimumWage,
    job.startDate,
    job.payDay,
    job.weeklyDays,
    job.dailyHours,
    job.contractStatus,
    job.weeklyIncluded ? 1 : 0,
    job.createdAt,
    job.updatedAt,
  );

  return job;
}

export function updateJob(jobId, patch) {
  const current = getJob(jobId);
  if (!current) return null;

  const updated = {
    ...current,
    ...patch,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: now(),
  };

  updateJobStmt.run(
    updated.workplace,
    updated.hourlyWage,
    updated.minimumWage,
    updated.startDate,
    updated.payDay,
    updated.weeklyDays,
    updated.dailyHours,
    updated.contractStatus,
    updated.weeklyIncluded ? 1 : 0,
    updated.updatedAt,
    jobId,
  );

  return updated;
}

export function deleteJob(jobId) {
  const result = deleteJobStmt.run(jobId);
  return result.changes > 0;
}

export function listWorkLogs(jobId, month) {
  const monthPattern = month ? `${month}%` : null;
  return listWorkLogsStmt.all(jobId, monthPattern, monthPattern).map(toWorkLog);
}

export function getWorkLog(logId) {
  return toWorkLog(getWorkLogStmt.get(logId));
}

export function createWorkLog(jobId, data) {
  const createdAt = now();
  const log = {
    id: createId("log"),
    jobId,
    ...data,
    createdAt,
    updatedAt: createdAt,
  };

  createWorkLogStmt.run(
    log.id,
    log.jobId,
    log.date,
    log.clockIn,
    log.clockOut,
    log.breakMinutes,
    log.memo,
    log.createdAt,
    log.updatedAt,
  );

  return log;
}

export function updateWorkLog(logId, patch) {
  const current = getWorkLog(logId);
  if (!current) return null;

  const updated = {
    ...current,
    ...patch,
    id: current.id,
    jobId: current.jobId,
    createdAt: current.createdAt,
    updatedAt: now(),
  };

  updateWorkLogStmt.run(
    updated.date,
    updated.clockIn,
    updated.clockOut,
    updated.breakMinutes,
    updated.memo,
    updated.updatedAt,
    logId,
  );

  return updated;
}

export function deleteWorkLog(logId) {
  const result = deleteWorkLogStmt.run(logId);
  return result.changes > 0;
}

export function addMessages(items) {
  db.exec("BEGIN");
  try {
    for (const item of items) {
      insertMessageStmt.run(item.id, item.jobId || null, item.role, item.text, item.createdAt);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return items;
}

export function listMessages({ jobId, limit = 50 } = {}) {
  return listMessagesStmt
    .all(jobId || null, jobId || null, limit)
    .reverse()
    .map(toMessage);
}

export function deleteMessages({ jobId } = {}) {
  if (jobId === undefined) {
    const result = deleteAllMessagesStmt.run();
    return result.changes;
  }

  if (jobId === null) {
    const result = deleteMessagesWithoutJobStmt.run();
    return result.changes;
  }

  const result = deleteMessagesByJobStmt.run(jobId);
  return result.changes;
}

export function closeStore() {
  db.close();
}

export { createId, dbPath, now };
