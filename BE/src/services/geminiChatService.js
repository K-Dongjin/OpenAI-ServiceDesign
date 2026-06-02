import { getLaborLawConfig, getLaborLawContext } from "./laborLawService.js";

const GEMINI_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

function getEnv(name, fallback = "") {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : fallback;
}

function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function summarizeJob(job) {
  if (!job) return "No saved job information.";

  return [
    `Workplace: ${job.workplace || "unknown"}`,
    `Hourly wage: ${job.hourlyWage ?? "unknown"}`,
    `Minimum wage: ${job.minimumWage ?? "unknown"}`,
    `Daily hours: ${job.dailyHours ?? "unknown"}`,
    `Weekly days: ${job.weeklyDays ?? "unknown"}`,
    `Pay day: ${job.payDay ?? "unknown"}`,
    `Contract status: ${job.contractStatus || "unknown"}`,
    `Weekly allowance included: ${job.weeklyIncluded ? "yes" : "no"}`,
  ].join("\n");
}

function summarizeLogs(logs) {
  if (!Array.isArray(logs) || !logs.length) {
    return "No work logs for the selected month.";
  }

  const preview = logs.slice(0, 12).map((log) =>
    [
      `Date: ${log.date || "unknown"}`,
      `Clock in: ${log.clockIn || "unknown"}`,
      `Clock out: ${log.clockOut || "unknown"}`,
      `Break minutes: ${log.breakMinutes ?? 0}`,
      `Memo: ${log.memo || "-"}`,
    ].join(", "),
  );

  return [`Total logs: ${logs.length}`, ...preview].join("\n");
}

function buildPrompt({ message, month, job, logs, laborLawContext }) {
  return [
    "You are an assistant for part-time workers in Korea.",
    "Focus on labor issues such as employment contracts, wages, weekly allowance, breaks, and resignation.",
    "Use the provided Labor Standards Act excerpts as the primary legal reference when they are relevant.",
    "If the provided excerpts directly answer the question, base the answer on them first.",
    "If the provided excerpts are missing or not sufficient, you may supplement the answer with your general knowledge instead of refusing.",
    "Do not claim to be a lawyer and avoid overconfident legal conclusions.",
    "If the answer is uncertain, say what additional facts are needed and suggest official consultation channels.",
    "When relying on the Labor Standards Act excerpts, mention the article number naturally in the answer.",
    "If you had to supplement beyond the provided excerpts, say that the specific basis was not clearly found in the provided PDF excerpts.",
    "Return only JSON with keys: text, recommendedActions, officialLinks.",
    "recommendedActions must be an array of short strings.",
    "officialLinks must be an array of objects with label and url.",
    "",
    `[Selected month] ${month || "unknown"}`,
    "",
    "[Saved job summary]",
    summarizeJob(job),
    "",
    "[Work log summary]",
    summarizeLogs(logs),
    "",
    `[Labor Standards Act match count] ${laborLawContext.matchedCount || 0}`,
    `[Labor Standards Act top match score] ${laborLawContext.maxScore || 0}`,
    "",
    "[Labor Standards Act excerpts]",
    laborLawContext.excerpts.length
      ? laborLawContext.excerpts.join("\n\n---\n\n")
      : "No matching Labor Standards Act excerpt was found for this question.",
    "",
    "[User question]",
    message,
  ].join("\n");
}

function cleanJsonFence(text) {
  return text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
}

function parseCandidateText(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("\n")
    .trim();
}

function normalizeOfficialLinks(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      label: typeof item.label === "string" ? item.label.trim() : "",
      url: typeof item.url === "string" ? item.url.trim() : "",
    }))
    .filter((item) => item.label && item.url);
}

export function getGeminiChatConfig() {
  return {
    provider: "gemini",
    model: getEnv("GEMINI_MODEL", "gemini-2.5-flash"),
    hasApiKey: Boolean(getEnv("GEMINI_API_KEY")),
    ...getLaborLawConfig(),
    maxOutputTokens: toNumber(getEnv("GEMINI_MAX_OUTPUT_TOKENS"), 500),
    temperature: toNumber(getEnv("GEMINI_TEMPERATURE"), 0.3),
  };
}

export function isGeminiChatReady() {
  return Boolean(getEnv("GEMINI_API_KEY"));
}

export async function buildGeminiChatResponse({ message, month, job, logs }) {
  const apiKey = getEnv("GEMINI_API_KEY");
  const model = getEnv("GEMINI_MODEL", "gemini-2.5-flash");
  const maxOutputTokens = toNumber(getEnv("GEMINI_MAX_OUTPUT_TOKENS"), 500);
  const temperature = toNumber(getEnv("GEMINI_TEMPERATURE"), 0.3);

  if (!apiKey) {
    return null;
  }

  const laborLawContext = await getLaborLawContext([
    message,
    month,
    summarizeJob(job),
    summarizeLogs(logs),
  ]);

  const response = await fetch(
    `${GEMINI_API_BASE_URL}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: buildPrompt({ message, month, job, logs, laborLawContext }) }],
          },
        ],
        generationConfig: {
          temperature,
          maxOutputTokens,
          responseMimeType: "application/json",
          thinkingConfig: {
            thinkingBudget: 0,
          },
        },
      }),
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    const error = new Error(`Gemini request failed with status ${response.status}`);
    error.status = response.status;
    error.details = errorText;
    throw error;
  }

  const payload = await response.json();
  const rawText = parseCandidateText(payload);
  if (!rawText) return null;

  let parsed;
  try {
    parsed = JSON.parse(cleanJsonFence(rawText));
  } catch {
    return null;
  }

  if (typeof parsed?.text !== "string" || !parsed.text.trim()) {
    return null;
  }

  return {
    text: parsed.text.trim(),
    recommendedActions: Array.isArray(parsed.recommendedActions)
      ? parsed.recommendedActions.filter((item) => typeof item === "string" && item.trim())
      : [],
    officialLinks: normalizeOfficialLinks(parsed.officialLinks),
    rawResponse: payload,
  };
}
