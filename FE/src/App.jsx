import { useEffect, useMemo, useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import Topbar from "./components/Topbar.jsx";
import Chat from "./pages/Chat.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import JobSetup from "./pages/JobSetup.jsx";
import Payroll from "./pages/Payroll.jsx";
import WorkLogs from "./pages/WorkLogs.jsx";
import {
  createChatMessage,
  createJob,
  createWorkLog,
  deleteChatMessages,
  deleteJob,
  deleteWorkLog,
  getHealth,
  getPayroll,
  listChatMessages,
  listConsultationLinks,
  listJobs,
  listMinimumWages,
  listWorkLogs,
  previewPayroll,
  updateWorkLog,
  updateJob as updateJobRequest,
} from "./api/client.js";
import { buildBotReply } from "./utils/chat.js";
import { calculatePayroll as calculatePayrollLocally, getSetupChecks } from "./utils/payroll.js";
import { createDefaultState, loadState, saveState, STORAGE_KEY } from "./utils/storage.js";

const views = {
  dashboard: "대시보드",
  setup: "알바 시작",
  logs: "근무 기록",
  payroll: "급여 확인",
  chat: "AI 상담",
};

function getLatestJob(jobs = []) {
  return [...jobs].sort((a, b) => {
    const next = new Date(b.updatedAt || b.createdAt || 0).getTime();
    const previous = new Date(a.updatedAt || a.createdAt || 0).getTime();
    return next - previous;
  })[0];
}

function toJobPayload(job) {
  return {
    workplace: job.workplace.trim(),
    hourlyWage: Number(job.hourlyWage) || 0,
    minimumWage: Number(job.minimumWage) || 0,
    startDate: job.startDate,
    payDay: Number(job.payDay) || 0,
    weeklyDays: Number(job.weeklyDays) || 0,
    dailyHours: Number(job.dailyHours) || 0,
    contractStatus: job.contractStatus,
    weeklyIncluded: Boolean(job.weeklyIncluded),
  };
}

function toWorkLogPayload(log) {
  return {
    date: log.date,
    clockIn: log.clockIn,
    clockOut: log.clockOut,
    breakMinutes: Number(log.breakMinutes) || 0,
    memo: (log.memo || "").trim(),
  };
}

function createLocalId(prefix) {
  return `${prefix}_${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(16).slice(2)}`}`;
}

function buildFallbackPayroll(job, logs, payroll) {
  const result = calculatePayrollLocally(logs, job, payroll.month);
  const expectedPay = Math.round(result.expectedPay);
  const paid = payroll.actualPaid === "" ? null : Number(payroll.actualPaid);

  return {
    jobId: job.id || "preview",
    month: payroll.month,
    totalHours: result.totalHours,
    basePay: Math.round(result.basePay),
    weeklyAllowance: Math.round(result.weeklyAllowance),
    expectedPay,
    actualPaid: Number.isFinite(paid) ? paid : null,
    difference: Number.isFinite(paid) ? Math.round(paid - expectedPay) : null,
    notes: [],
  };
}

function createFallbackChatMessages(text, state) {
  return [
    { id: createLocalId("local_msg"), role: "user", text },
    {
      id: createLocalId("local_msg"),
      role: "assistant",
      text: buildBotReply(text, {
        job: state.job,
        logs: state.logs,
        payroll: state.payroll,
      }),
    },
  ];
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [health, setHealth] = useState({
    status: "checking",
    service: "",
    message: "BE 연결 확인 중",
  });
  const [jobSync, setJobSync] = useState({
    status: "idle",
    message: "근무 조건은 브라우저 임시 저장 상태입니다.",
  });
  const [logSync, setLogSync] = useState({
    status: "idle",
    message: "근무 기록은 브라우저 임시 저장 상태입니다.",
  });
  const [payrollResult, setPayrollResult] = useState(null);
  const [payrollSync, setPayrollSync] = useState({
    status: "idle",
    message: "급여 계산은 입력값 기준으로 임시 계산됩니다.",
  });
  const [chatSync, setChatSync] = useState({
    status: "idle",
    message: "상담 메시지는 브라우저 임시 저장 상태입니다.",
  });
  const [referenceData, setReferenceData] = useState({
    minimumWageInfo: null,
    consultationLinks: [],
  });

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3000);

    getHealth({ signal: controller.signal })
      .then((data) => {
        setHealth({
          status: "connected",
          service: data.service || "BE",
          message: "BE 연결됨",
        });
      })
      .catch(() => {
        setHealth({
          status: "disconnected",
          service: "",
          message: "BE 연결 실패",
        });
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      listMinimumWages({ signal: controller.signal }),
      listConsultationLinks({ signal: controller.signal }),
    ])
      .then(([minimumWages, consultationLinks]) => {
        setReferenceData({
          minimumWageInfo: minimumWages.items?.[0] || null,
          consultationLinks: consultationLinks.items || [],
        });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
      });

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setJobSync({ status: "loading", message: "BE에서 근무 조건을 불러오는 중입니다." });

    listJobs({ signal: controller.signal })
      .then(({ jobs }) => {
        const latestJob = getLatestJob(jobs);
        if (!latestJob) {
          setJobSync({ status: "idle", message: "BE에 저장된 근무 조건이 없습니다." });
          return;
        }

        setState((current) => ({
          ...current,
          job: { ...current.job, ...latestJob },
        }));
        setJobSync({ status: "saved", message: "BE에서 근무 조건을 불러왔습니다." });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setJobSync({
          status: "offline",
          message: "BE 연결 실패. 브라우저 임시 저장값을 사용합니다.",
        });
      });

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!state.job.id) {
      setLogSync({
        status: "idle",
        message: "근무 조건을 먼저 저장하면 BE에 근무 기록을 저장할 수 있습니다.",
      });
      return;
    }

    const controller = new AbortController();
    setLogSync({ status: "loading", message: "BE에서 근무 기록을 불러오는 중입니다." });

    listWorkLogs(state.job.id, { signal: controller.signal })
      .then(({ logs }) => {
        setState((current) => {
          const localLogs = current.logs.filter((log) => String(log.id).startsWith("local_log"));
          return { ...current, logs: [...logs, ...localLogs] };
        });
        setLogSync({ status: "saved", message: "BE에서 근무 기록을 불러왔습니다." });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        const message =
          error.status === 404
            ? "BE에 근무 조건이 없습니다. 근무 조건을 다시 저장하면 기록도 연동됩니다."
            : "BE 연결 실패. 브라우저 임시 저장값을 사용합니다.";
        setLogSync({ status: error.status === 404 ? "error" : "offline", message });
      });

    return () => {
      controller.abort();
    };
  }, [state.job.id]);

  useEffect(() => {
    const fallback = buildFallbackPayroll(state.job, state.logs, state.payroll);
    setPayrollResult(fallback);

    if (!state.payroll.month) {
      setPayrollSync({ status: "idle", message: "계산할 월을 선택하세요." });
      return;
    }

    const controller = new AbortController();
    const actualPaid = state.payroll.actualPaid;
    const hasLocalLogs = state.logs.some((log) => String(log.id).startsWith("local_log"));
    const shouldUseSavedPayroll = state.job.id && !hasLocalLogs;

    setPayrollSync({
      status: "loading",
      message: shouldUseSavedPayroll
        ? "BE에서 급여를 계산하는 중입니다."
        : "BE preview로 급여를 계산하는 중입니다.",
    });

    const request = shouldUseSavedPayroll
      ? getPayroll(state.job.id, { month: state.payroll.month, actualPaid, signal: controller.signal })
      : previewPayroll(
          {
            job: state.job,
            logs: state.logs,
            month: state.payroll.month,
            actualPaid,
          },
          { signal: controller.signal },
        );

    request
      .then((result) => {
        setPayrollResult(result);
        setPayrollSync({ status: "saved", message: "BE 계산 결과를 반영했습니다." });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setPayrollResult(fallback);
        setPayrollSync({
          status: error.status === 400 ? "error" : "offline",
          message: error.status === 400 ? error.message : "BE 계산 실패. FE 임시 계산 결과를 사용합니다.",
        });
      });

    return () => {
      controller.abort();
    };
  }, [state.job, state.logs, state.payroll]);

  useEffect(() => {
    const controller = new AbortController();
    setChatSync({ status: "loading", message: "BE에서 상담 기록을 불러오는 중입니다." });

    listChatMessages({
      jobId: state.job.id ?? null,
      limit: 50,
      signal: controller.signal,
    })
      .then(({ messages }) => {
        if (!messages.length) {
          setChatSync({ status: "idle", message: "아직 저장된 상담 기록이 없습니다." });
          return;
        }

        setState((current) => {
          const localMessages = current.messages.filter((message) => String(message.id).startsWith("local_msg"));
          const persisted = messages.filter((message) => !String(message.id).startsWith("local_msg"));
          return {
            ...current,
            messages: [...persisted, ...localMessages],
          };
        });
        setChatSync({ status: "saved", message: "BE에서 상담 기록을 불러왔습니다." });
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setChatSync({
          status: "offline",
          message: "BE 연결 실패. 브라우저 임시 상담 기록을 사용합니다.",
        });
      });

    return () => {
      controller.abort();
    };
  }, [state.job.id]);

  const setupChecks = useMemo(() => getSetupChecks(state.job), [state.job]);
  const displayedPayroll = useMemo(
    () => payrollResult || buildFallbackPayroll(state.job, state.logs, state.payroll),
    [payrollResult, state.job, state.logs, state.payroll],
  );

  const updateJob = async (job) => {
    const localJob = { ...state.job, ...job };
    const payload = toJobPayload(localJob);

    setState((current) => ({ ...current, job: localJob }));
    setJobSync({ status: "saving", message: "BE에 근무 조건을 저장하는 중입니다." });

    try {
      const savedJob = localJob.id
        ? await updateJobRequest(localJob.id, payload).catch((error) => {
            if (error.status !== 404) throw error;
            return createJob(payload);
          })
        : await createJob(payload);

      setState((current) => ({ ...current, job: { ...current.job, ...savedJob } }));
      setJobSync({ status: "saved", message: "BE에 근무 조건을 저장했습니다." });
    } catch (error) {
      const message =
        error.status === 400 ? error.message : "BE 저장 실패. 브라우저 임시 저장값을 사용합니다.";
      setJobSync({ status: error.status === 400 ? "error" : "offline", message });
    }
  };

  const addLog = async (log) => {
    const payload = toWorkLogPayload(log);

    if (!state.job.id) {
      setState((current) => ({
        ...current,
        logs: [...current.logs, { id: createLocalId("local_log"), ...payload }],
      }));
      setLogSync({
        status: "offline",
        message: "근무 조건 저장 전이라 브라우저에만 기록했습니다.",
      });
      return true;
    }

    setLogSync({ status: "saving", message: "BE에 근무 기록을 저장하는 중입니다." });

    try {
      const savedLog = await createWorkLog(state.job.id, payload);
      setState((current) => ({ ...current, logs: [...current.logs, savedLog] }));
      setLogSync({ status: "saved", message: "BE에 근무 기록을 저장했습니다." });
      return true;
    } catch (error) {
      if (error.status === 400) {
        setLogSync({ status: "error", message: error.message });
        return false;
      }

      setState((current) => ({
        ...current,
        logs: [...current.logs, { id: createLocalId("local_log"), ...payload }],
      }));
      setLogSync({
        status: "offline",
        message: "BE 저장 실패. 브라우저 임시 저장값을 사용합니다.",
      });
      return true;
    }
  };

  const deleteLogItem = async (id) => {
    const currentLog = state.logs.find((log) => log.id === id);
    if (!currentLog) return;

    if (!state.job.id || String(id).startsWith("local_log")) {
      setState((current) => ({
        ...current,
        logs: current.logs.filter((log) => log.id !== id),
      }));
      setLogSync({ status: "idle", message: "브라우저 임시 기록을 삭제했습니다." });
      return;
    }

    setLogSync({ status: "saving", message: "BE 근무 기록을 삭제하는 중입니다." });

    try {
      await deleteWorkLog(id);
      setState((current) => ({
        ...current,
        logs: current.logs.filter((log) => log.id !== id),
      }));
      setLogSync({ status: "saved", message: "BE 근무 기록을 삭제했습니다." });
    } catch (error) {
      if (error.status === 404) {
        setState((current) => ({
          ...current,
          logs: current.logs.filter((log) => log.id !== id),
        }));
        setLogSync({ status: "idle", message: "이미 삭제된 기록이라 화면에서도 정리했습니다." });
        return;
      }
      setLogSync({ status: "offline", message: "BE 삭제 실패. 근무 기록을 유지합니다." });
    }
  };

  const updateLogItem = async (id, log) => {
    const payload = toWorkLogPayload(log);

    if (String(id).startsWith("local_log")) {
      setState((current) => ({
        ...current,
        logs: current.logs.map((item) => (item.id === id ? { ...item, ...payload } : item)),
      }));
      setLogSync({ status: "idle", message: "브라우저 임시 기록을 수정했습니다." });
      return true;
    }

    setLogSync({ status: "saving", message: "BE 근무 기록을 수정하는 중입니다." });

    try {
      const savedLog = await updateWorkLog(id, payload);
      setState((current) => ({
        ...current,
        logs: current.logs.map((item) => (item.id === id ? savedLog : item)),
      }));
      setLogSync({ status: "saved", message: "BE 근무 기록을 수정했습니다." });
      return true;
    } catch (error) {
      if (error.status === 400) {
        setLogSync({ status: "error", message: error.message });
        return false;
      }
      if (error.status === 404) {
        setLogSync({ status: "error", message: "수정할 근무 기록을 찾을 수 없습니다." });
        return false;
      }
      setLogSync({ status: "offline", message: "BE 수정 실패. 기존 근무 기록을 유지합니다." });
      return false;
    }
  };

  const updatePayroll = (payroll) => {
    setState((current) => ({ ...current, payroll: { ...current.payroll, ...payroll } }));
  };

  const submitChatMessage = async (text) => {
    setChatSync({ status: "saving", message: "BE에 상담 메시지를 전송하는 중입니다." });

    try {
      const response = await createChatMessage({
        jobId: state.job.id || undefined,
        message: text,
        context: {
          month: state.payroll.month,
        },
      });

      setState((current) => ({
        ...current,
        messages: [...current.messages, response.userMessage, response.assistantMessage],
      }));
      setChatSync({ status: "saved", message: "BE 상담 응답을 반영했습니다." });
      return true;
    } catch (error) {
      if (error.status === 400) {
        setChatSync({ status: "error", message: error.message });
        return false;
      }

      const fallbackMessages = createFallbackChatMessages(text, state);
      setState((current) => ({
        ...current,
        messages: [...current.messages, ...fallbackMessages],
      }));
      setChatSync({
        status: "offline",
        message: "BE 연결 실패. FE 임시 상담 응답을 사용합니다.",
      });
      return true;
    }
  };

  const switchView = (view) => {
    setState((current) => ({ ...current, currentView: view }));
  };

  const resetDemo = async () => {
    const jobId = state.job.id;
    localStorage.removeItem(STORAGE_KEY);
    setState(createDefaultState());
    setChatSync({ status: "idle", message: "상담 기록을 초기화했습니다." });

    if (!jobId) {
      await deleteChatMessages({ jobId: null }).catch(() => null);
      setJobSync({ status: "idle", message: "브라우저 입력값을 초기화했습니다." });
      setLogSync({ status: "idle", message: "브라우저 근무 기록을 초기화했습니다." });
      setPayrollSync({ status: "idle", message: "급여 계산을 초기화했습니다." });
      return;
    }

    setJobSync({ status: "saving", message: "BE 근무 조건을 초기화하는 중입니다." });
    setLogSync({ status: "saving", message: "BE 근무 기록을 초기화하는 중입니다." });
    setPayrollSync({ status: "saving", message: "급여 계산을 초기화하는 중입니다." });

    try {
      await Promise.all([deleteJob(jobId), deleteChatMessages({ jobId }), deleteChatMessages({ jobId: null })]);
      setJobSync({ status: "idle", message: "BE 근무 조건을 초기화했습니다." });
      setLogSync({ status: "idle", message: "BE 근무 기록을 초기화했습니다." });
      setPayrollSync({ status: "idle", message: "급여 계산을 초기화했습니다." });
      setChatSync({ status: "idle", message: "상담 기록을 초기화했습니다." });
    } catch (error) {
      if (error.status === 404) {
        setJobSync({ status: "idle", message: "브라우저 입력값을 초기화했습니다." });
        setLogSync({ status: "idle", message: "브라우저 근무 기록을 초기화했습니다." });
        setPayrollSync({ status: "idle", message: "급여 계산을 초기화했습니다." });
        setChatSync({ status: "idle", message: "상담 기록을 초기화했습니다." });
        return;
      }
      setJobSync({ status: "offline", message: "BE 초기화 실패. 브라우저 입력값만 초기화했습니다." });
      setLogSync({ status: "offline", message: "BE 초기화 실패. 브라우저 근무 기록만 초기화했습니다." });
      setPayrollSync({ status: "offline", message: "BE 초기화 실패. FE 계산으로 유지합니다." });
      setChatSync({ status: "offline", message: "BE 초기화 실패. 브라우저 상담 기록만 초기화했습니다." });
    }
  };

  return (
    <div className="app-shell">
      <Sidebar currentView={state.currentView} views={views} onSwitchView={switchView} />
      <main className="main-panel">
        <Topbar health={health} title={views[state.currentView]} onReset={resetDemo} />

        {state.currentView === "dashboard" && (
          <Dashboard job={state.job} logs={state.logs} setupChecks={setupChecks} />
        )}
        {state.currentView === "setup" && (
          <JobSetup
            job={state.job}
            checks={setupChecks}
            jobSync={jobSync}
            minimumWageInfo={referenceData.minimumWageInfo}
            onSave={updateJob}
          />
        )}
        {state.currentView === "logs" && (
          <WorkLogs
            job={state.job}
            logSync={logSync}
            logs={state.logs}
            onAddLog={addLog}
            onDeleteLog={deleteLogItem}
            onUpdateLog={updateLogItem}
          />
        )}
        {state.currentView === "payroll" && (
          <Payroll
            job={state.job}
            payroll={state.payroll}
            payrollResult={displayedPayroll}
            payrollSync={payrollSync}
            onChange={updatePayroll}
          />
        )}
        {state.currentView === "chat" && (
          <Chat
            messages={state.messages}
            chatSync={chatSync}
            consultationLinks={referenceData.consultationLinks}
            onSubmitMessage={submitChatMessage}
          />
        )}
      </main>
    </div>
  );
}
