import { mkdirSync } from "node:fs";
import { readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const relayRoot = process.env.CHAT_RELAY_DIR || path.resolve(process.cwd(), "runtime", "codex-relay");
const requestsDir = path.join(relayRoot, "requests");
const responsesDir = path.join(relayRoot, "responses");
const timeoutMs = Number(process.env.CHAT_RELAY_TIMEOUT_MS) || 30000;
const pollIntervalMs = Number(process.env.CHAT_RELAY_POLL_MS) || 1000;

mkdirSync(requestsDir, { recursive: true });
mkdirSync(responsesDir, { recursive: true });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRequestPath(requestId) {
  return path.join(requestsDir, `${requestId}.json`);
}

function getResponsePath(requestId) {
  return path.join(responsesDir, `${requestId}.json`);
}

export async function enqueueRelayRequest({ requestId, job, logs, month, message }) {
  const payload = {
    requestId,
    createdAt: new Date().toISOString(),
    message,
    month,
    job: job || null,
    logs: logs || [],
    instructions:
      "Use this request as chat context. Write a JSON response file with fields: text, recommendedActions (array), officialLinks (array of {label,url}).",
  };

  await writeFile(getRequestPath(requestId), JSON.stringify(payload, null, 2), "utf8");
}

export async function waitForRelayResponse(requestId) {
  const responsePath = getResponsePath(requestId);
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    try {
      await stat(responsePath);
      const raw = await readFile(responsePath, "utf8");
      const parsed = JSON.parse(raw);
      return {
        text: typeof parsed.text === "string" ? parsed.text.trim() : "",
        recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions : [],
        officialLinks: Array.isArray(parsed.officialLinks) ? parsed.officialLinks : [],
      };
    } catch (error) {
      if (error?.code !== "ENOENT") {
        throw error;
      }
    }
    await sleep(pollIntervalMs);
  }

  return null;
}

export async function cleanupRelayFiles(requestId) {
  await Promise.allSettled([rm(getRequestPath(requestId), { force: true }), rm(getResponsePath(requestId), { force: true })]);
}

export function getRelayConfig() {
  return {
    relayRoot,
    requestsDir,
    responsesDir,
    timeoutMs,
    pollIntervalMs,
  };
}
