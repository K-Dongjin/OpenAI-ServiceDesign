import { Router } from "express";
import { HttpError } from "../middlewares/errorHandler.js";
import { addMessages, createId, deleteMessages, getJob, listMessages, listWorkLogs } from "../repositories/memoryStore.js";
import { buildChatResponse, createChatMessages } from "../services/chatService.js";
import { buildGeminiChatResponse, getGeminiChatConfig, isGeminiChatReady } from "../services/geminiChatService.js";
import { cleanupRelayFiles, enqueueRelayRequest, getRelayConfig, waitForRelayResponse } from "../services/relayChatService.js";

const router = Router();
const chatProvider = process.env.CHAT_PROVIDER || "rule";

function buildDefaultLinks() {
  return [
    {
      label: "고용노동부 고객상담센터",
      url: "https://1350.moel.go.kr/",
    },
  ];
}

function buildGeminiErrorResponse(error) {
  if (error?.status === 429) {
    return {
      text: "현재 Gemini 사용 한도를 초과해서 AI 상담을 진행할 수 없습니다. 잠시 후 다시 시도하거나 Gemini API 한도 상태를 확인해 주세요.",
      recommendedActions: ["잠시 후 다시 시도", "Gemini API quota 또는 billing 상태 확인"],
    };
  }

  return {
    text: "현재 Gemini AI 상담을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.",
    recommendedActions: ["잠시 후 다시 시도", "Gemini API 상태 확인"],
  };
}

router.post("/messages", async (req, res) => {
  const { jobId, message, context = {} } = req.body;
  if (!message || typeof message !== "string") {
    throw new HttpError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", [
      { field: "message", message: "메시지는 필수 문자열입니다." },
    ]);
  }

  const job = jobId ? getJob(jobId) : null;
  if (jobId && !job) {
    throw new HttpError(404, "JOB_NOT_FOUND", "근무 조건을 찾을 수 없습니다.");
  }

  const month = context.month || new Date().toISOString().slice(0, 7);
  const logs = job ? listWorkLogs(job.id, month) : [];

  let assistant = null;
  let officialLinks = buildDefaultLinks();
  let responseProvider = "rule";

  if (chatProvider === "gemini" && isGeminiChatReady()) {
    try {
      const geminiResponse = await buildGeminiChatResponse({
        message,
        month,
        job,
        logs,
      });

      if (geminiResponse?.text) {
        assistant = {
          text: geminiResponse.text,
          recommendedActions: geminiResponse.recommendedActions,
        };
        responseProvider = "gemini";
        if (geminiResponse.officialLinks.length) {
          officialLinks = geminiResponse.officialLinks;
        }
      }
    } catch (error) {
      assistant = buildGeminiErrorResponse(error);
      responseProvider = "gemini";
    }
  } else if (chatProvider === "relay") {
    const relayRequestId = createId("relay");
    await enqueueRelayRequest({
      requestId: relayRequestId,
      job,
      logs,
      month,
      message,
    });

    const relayResponse = await waitForRelayResponse(relayRequestId);
    await cleanupRelayFiles(relayRequestId);

    if (relayResponse?.text) {
      assistant = {
        text: relayResponse.text,
        recommendedActions: relayResponse.recommendedActions,
      };
      responseProvider = "relay";
      if (relayResponse.officialLinks.length) {
        officialLinks = relayResponse.officialLinks;
      }
    } else {
      assistant = {
        text: "로컬 relay 응답이 시간 안에 도착하지 않아 규칙 기반 답변으로 전환했습니다.",
        recommendedActions: ["relay 응답 파일 확인", "질문 다시 전송"],
      };
    }
  }

  if (!assistant || !assistant.text) {
    assistant = buildChatResponse({ job, logs, month, text: message });
  }

  const { userMessage, assistantMessage } = createChatMessages({
    jobId,
    userText: message,
    assistantText: assistant.text,
  });
  addMessages([userMessage, assistantMessage]);

  res.status(201).json({
    userMessage,
    assistantMessage,
    recommendedActions: assistant.recommendedActions,
    officialLinks,
    provider: responseProvider,
  });
});

router.get("/messages", (req, res) => {
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  res.json({
    messages: listMessages({ jobId: req.query.jobId, limit }),
  });
});

router.delete("/messages", (req, res) => {
  const hasJobId = Object.prototype.hasOwnProperty.call(req.query, "jobId");
  const rawJobId = hasJobId ? req.query.jobId : undefined;
  const jobId = rawJobId === "null" || rawJobId === "" ? null : rawJobId;

  res.json({
    deletedCount: deleteMessages({ jobId }),
  });
});

router.get("/provider", (_req, res) => {
  res.json({
    provider: chatProvider,
    ...(chatProvider === "gemini" ? getGeminiChatConfig() : {}),
    ...(chatProvider === "relay" ? getRelayConfig() : {}),
  });
});

export default router;
