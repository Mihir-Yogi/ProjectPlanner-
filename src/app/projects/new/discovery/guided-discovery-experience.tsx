"use client";

import { useUser } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import { jsPDF } from "jspdf";
import { useAppPreferences } from "@/components/app-preferences";
import {
  isQuestionLanguage,
  saveAppPreferences,
} from "@/lib/app-preferences";
import { createWhatsAppShareUrl } from "@/lib/project-sharing";
import { isProjectId, type SavedProjectDraft } from "@/lib/project-schema";
import { getSavedProject, saveProject } from "@/lib/project-storage";
import { getSyncedProject, saveSyncedProject } from "@/lib/project-sync";
import styles from "./guided-discovery-experience.module.css";

const QUESTION_IDS = [
  "project_type",
  "primary_goal",
  "target_users",
  "first_version_features",
  "platform_preference",
  "constraints",
] as const;

type QuestionId = (typeof QUESTION_IDS)[number];

const MULTI_SELECT_QUESTION_IDS = new Set<QuestionId>([
  "target_users",
  "first_version_features",
  "constraints",
]);

type GeneratedQuestion = {
  id: QuestionId;
  question: string;
  options: string[];
};

type AiUsage = {
  remaining: number;
  limit: number;
  resetsAt: string;
  kind: "guest" | "account";
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type AiPlanSuggestion = Pick<SavedProjectDraft, "title" | "brief" | "scope">;

type AiCreditRequest = {
  id: string;
  status: "pending" | "approved" | "denied";
  createdAt: string;
  grantAmount?: number | null;
  adminNote?: string | null;
};

const AI_PLANNING_STAGES = [
  {
    label: "Describe",
    title: "Start with your idea",
    description:
      "Share the project name, what it should do, and who it is for.",
  },
  {
    label: "Discover",
    title: "Find the important details",
    description:
      "Gemini creates focused questions to clarify your goals and first steps.",
  },
  {
    label: "Plan",
    title: "Shape a plan you can use",
    description:
      "Review an editable project brief and scope, then save or keep refining.",
  },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAiUsage(value: unknown): value is AiUsage {
  return (
    isRecord(value) &&
    typeof value.remaining === "number" &&
    Number.isInteger(value.remaining) &&
    typeof value.limit === "number" &&
    Number.isInteger(value.limit) &&
    typeof value.resetsAt === "string" &&
    (value.kind === "guest" || value.kind === "account")
  );
}

function isQuestionId(value: unknown): value is QuestionId {
  return (
    typeof value === "string" &&
    QUESTION_IDS.includes(value as QuestionId)
  );
}

function isGeneratedQuestion(value: unknown): value is GeneratedQuestion {
  return (
    isRecord(value) &&
    isQuestionId(value.id) &&
    typeof value.question === "string" &&
    value.question.trim().length > 0 &&
    value.question.length <= 240 &&
    Array.isArray(value.options) &&
    value.options.length >= 4 &&
    value.options.length <= 5 &&
    value.options.every(
      (option) =>
        typeof option === "string" &&
        option.trim().length > 0 &&
        option.length <= 180,
    )
  );
}

function isQuestionSet(value: unknown): value is GeneratedQuestion[] {
  if (!Array.isArray(value) || value.length !== QUESTION_IDS.length) {
    return false;
  }

  const questions = value.filter(isGeneratedQuestion);
  return (
    questions.length === QUESTION_IDS.length &&
    new Set(questions.map((question) => question.id)).size ===
      QUESTION_IDS.length &&
    QUESTION_IDS.every((id) =>
      questions.some((question) => question.id === id),
    )
  );
}

function isAiPlanSuggestion(value: unknown): value is AiPlanSuggestion {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    typeof value.brief === "string" &&
    Array.isArray(value.scope) &&
    value.scope.length > 0 &&
    value.scope.every((item) => typeof item === "string")
  );
}

function getErrorMessage(result: unknown, fallback: string) {
  return isRecord(result) && typeof result.error === "string"
    ? result.error
    : fallback;
}

function AiPlanningShowcase({
  status,
  isWorking,
  completedStage,
}: {
  status: string;
  isWorking: boolean;
  completedStage: number;
}) {
  const [selectedStage, setSelectedStage] = useState(0);
  const selected = AI_PLANNING_STAGES[selectedStage];

  return (
    <aside
      className={styles.aiShowcase}
      aria-label="How AI helps plan your project"
    >
      <div className={styles.aiShowcaseTop}>
        <div
          className={`${styles.aiOrb} ${isWorking ? styles.aiOrbWorking : ""}`}
          aria-hidden="true"
        >
          <span className={styles.aiOrbRing} />
          <span className={styles.aiOrbCore} />
          <span className={styles.aiOrbSpark} />
        </div>
        <div className={styles.aiEngineCopy}>
          <p className={styles.aiShowcaseLabel}>
            <span
              className={`${styles.aiLiveDot} ${isWorking ? styles.aiLiveDotWorking : ""}`}
              aria-hidden="true"
            />
            AI PLANNING STUDIO
          </p>
          <p className={styles.aiShowcaseStatus} aria-live="polite">
            {status}
          </p>
        </div>
      </div>

      <div className={styles.aiStageButtons} role="group" aria-label="Explore the planning steps">
        {AI_PLANNING_STAGES.map((stage, index) => (
          <button
            className={`${styles.aiStageButton} ${
              selectedStage === index ? styles.aiStageSelected : ""
            } ${index < completedStage ? styles.aiStageComplete : ""}`}
            key={stage.label}
            type="button"
            aria-pressed={selectedStage === index}
            onClick={() => setSelectedStage(index)}
          >
            <span className={styles.aiStageMarker} aria-hidden="true">
              {index < completedStage ? "✓" : `0${index + 1}`}
            </span>
            <span>{stage.label}</span>
          </button>
        ))}
      </div>

      <div
        className={styles.aiStageDescription}
        aria-live="polite"
        key={selectedStage}
      >
        <p className={styles.aiStageTitle}>{selected.title}</p>
        <p>{selected.description}</p>
      </div>
    </aside>
  );
}

function isAiCreditRequest(value: unknown): value is AiCreditRequest {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.status === "pending" ||
      value.status === "approved" ||
      value.status === "denied") &&
    typeof value.createdAt === "string" &&
    (value.grantAmount === undefined ||
      value.grantAmount === null ||
      typeof value.grantAmount === "number") &&
    (value.adminNote === undefined ||
      value.adminNote === null ||
      typeof value.adminNote === "string")
  );
}

async function fetchAiCreditStatus(): Promise<{
  request: AiCreditRequest | null;
  usage: AiUsage;
}> {
  const response = await fetch("/api/ai/credits", { cache: "no-store" });
  const result: unknown = await response.json();
  if (!response.ok) {
    throw new Error(
      getErrorMessage(result, "Credit request status could not be loaded."),
    );
  }
  if (!isRecord(result) || !isAiUsage(result.usage)) {
    throw new Error("Credit request status returned invalid data.");
  }
  if (
    result.request !== null &&
    result.request !== undefined &&
    !isAiCreditRequest(result.request)
  ) {
    throw new Error("Credit request status returned invalid request data.");
  }
  return {
    usage: result.usage,
    request:
      result.request === null || result.request === undefined
        ? null
        : result.request,
  };
}

function AiCreditRequestPanel({
  isSignedIn,
  setAiRemaining,
}: {
  isSignedIn: boolean;
  setAiRemaining: Dispatch<SetStateAction<number | null>>;
}) {
  const [creditRequest, setCreditRequest] = useState<AiCreditRequest | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const refreshStatus = useCallback(async () => {
    if (!isSignedIn) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { usage, request } = await fetchAiCreditStatus();
      setAiRemaining(usage.remaining);
      setCreditRequest(request);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Credit request status could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, setAiRemaining]);

  useEffect(() => {
    if (!isSignedIn) {
      return;
    }

    let active = true;
    fetchAiCreditStatus()
      .then(({ usage, request }) => {
        if (active) {
          setAiRemaining(usage.remaining);
          setCreditRequest(request);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Credit request status could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isSignedIn, setAiRemaining]);

  async function submitRequest() {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/ai/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "The additional-credit request could not be sent."),
        );
      }
      if (!isRecord(result) || !isAiCreditRequest(result.request)) {
        throw new Error("The additional-credit request returned invalid data.");
      }
      setCreditRequest(result.request);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "The additional-credit request could not be sent.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isPending = creditRequest?.status === "pending";

  return (
    <section className={styles.aiCreditPanel} aria-labelledby="ai-credit-title">
      <div>
        <p className={styles.questionEyebrow}>Daily AI limit reached</p>
        <h2 id="ai-credit-title">Need more AI requests?</h2>
        <p>
          Ask an admin to add 5, 10, or a custom number of requests. Approved
          credits expire at the next UTC daily reset.
        </p>
      </div>
      {isSignedIn ? (
        loading ? (
          <p className={styles.aiUsageNote} role="status">
            Checking your request status…
          </p>
        ) : isPending ? (
          <div className={styles.aiCreditStatus}>
            <p className={styles.aiUsageNote} role="status">
              Your request is waiting for admin review.
            </p>
            <button
              className={styles.aiInlineButton}
              type="button"
              disabled={loading}
              onClick={() => void refreshStatus()}
            >
              Check status
            </button>
          </div>
        ) : (
          <button
            className={styles.secondaryButton}
            type="button"
            disabled={submitting}
            onClick={() => void submitRequest()}
          >
            {submitting
              ? "Sending request…"
              : creditRequest?.status === "denied"
                ? "Request credits again"
                : creditRequest?.status === "approved"
                  ? "Request more credits"
                  : "Request extra AI credits"}
          </button>
        )
      ) : (
        <p className={styles.aiUsageNote}>
          Sign in to request extra credits from an admin.
        </p>
      )}
      {creditRequest?.status === "denied" && creditRequest.adminNote ? (
        <p className={styles.aiUsageNote}>
          Admin note: {creditRequest.adminNote}
        </p>
      ) : null}
      {error ? (
        <p className={styles.aiError} role="alert">
          {error}
          <button
            className={styles.aiInlineButton}
            type="button"
            onClick={() => void refreshStatus()}
          >
            Check status
          </button>
        </p>
      ) : null}
    </section>
  );
}

export function GuidedDiscoveryExperience() {
  const { isLoaded: isAuthLoaded, isSignedIn } = useUser();
  const { preferences } = useAppPreferences();
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draftId");
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [marketContext, setMarketContext] = useState("");
  const [draftLoadResult, setDraftLoadResult] = useState<{
    projectId: string;
    isSignedIn: boolean;
    error?: string;
  } | null>(null);
  const [questions, setQuestions] = useState<GeneratedQuestion[] | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [questionDirection, setQuestionDirection] = useState<
    "forward" | "backward"
  >("forward");
  const wizardRef = useRef<HTMLElement | null>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const [isPresentationFullscreen, setIsPresentationFullscreen] =
    useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const [selectedAnswers, setSelectedAnswers] = useState<
    Partial<Record<QuestionId, string[]>>
  >({});
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  const [questionStatus, setQuestionStatus] = useState("");
  const [questionError, setQuestionError] = useState("");
  const [languageSaveError, setLanguageSaveError] = useState("");
  const [aiRemaining, setAiRemaining] = useState<number | null>(null);
  const [planTitle, setPlanTitle] = useState("");
  const [planBrief, setPlanBrief] = useState("");
  const [planScope, setPlanScope] = useState<string[]>([]);
  const [scopeDraft, setScopeDraft] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState<AiPlanSuggestion | null>(
    null,
  );
  const [aiError, setAiError] = useState("");
  const [aiStatus, setAiStatus] = useState("");
  const [isGeneratingAiPlan, setIsGeneratingAiPlan] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState("");
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [pdfStatus, setPdfStatus] = useState("");

  const draftLoadMatchesCurrent =
    draftId !== null &&
    draftLoadResult?.projectId === draftId &&
    draftLoadResult.isSignedIn === Boolean(isSignedIn);
  const isLoadingDraft =
    Boolean(draftId) && (!isAuthLoaded || !draftLoadMatchesCurrent);
  const draftLoadError = draftLoadMatchesCurrent
    ? draftLoadResult?.error ?? ""
    : "";

  useEffect(() => {
    if (!draftId || !isAuthLoaded) {
      return;
    }

    let active = true;

    void Promise.resolve()
      .then(() => {
        if (!isProjectId(draftId)) {
          throw new Error("The saved idea link is invalid.");
        }

        return isSignedIn
          ? getSyncedProject(draftId)
          : getSavedProject(draftId);
      })
      .then((project) => {
        if (!project || project.status !== "draft") {
          throw new Error(
            "This quick idea could not be found. Open Projects and try again.",
          );
        }

        if (!active) {
          return;
        }

        setProjectName(project.title);
        setProjectDescription(project.brief);
        setPlanTitle(project.title);
        setPlanBrief(project.brief);
        setSavedProjectId(project.id);
        setDraftLoadResult({ projectId: draftId, isSignedIn: Boolean(isSignedIn) });
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }

        setDraftLoadResult({
          projectId: draftId,
          isSignedIn: Boolean(isSignedIn),
          error:
            error instanceof Error
              ? error.message
              : "The saved idea could not be loaded.",
        });
      });

    return () => {
      active = false;
    };
  }, [draftId, isAuthLoaded, isSignedIn]);

  const currentQuestion = questions?.[questionIndex];
  const isReview = questions !== null && questionIndex >= questions.length;

  useEffect(() => {
    if (questions) {
      stepHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [isReview, questionIndex, questions]);

  useEffect(() => {
    function syncFullscreenState() {
      setIsPresentationFullscreen(
        document.fullscreenElement === wizardRef.current,
      );
    }

    function exitFullscreenOnEscape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        document.fullscreenElement === wizardRef.current
      ) {
        void exitPresentationFullscreen();
      }
    }

    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("keydown", exitFullscreenOnEscape);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("keydown", exitFullscreenOnEscape);
    };
  }, []);

  async function togglePresentationFullscreen() {
    const wizard = wizardRef.current;
    setFullscreenError("");

    if (!wizard) {
      setFullscreenError("The presentation area is not available yet.");
      return;
    }

    if (document.fullscreenElement === wizard) {
      await exitPresentationFullscreen();
      return;
    }

    if (typeof wizard.requestFullscreen !== "function") {
      setFullscreenError("Full-screen presentation is not supported by this browser.");
      return;
    }

    try {
      await wizard.requestFullscreen();
    } catch (error) {
      console.error("Could not enter the discovery presentation.", error);
      setFullscreenError(
        "Full-screen mode could not start. Check your browser permissions and try again.",
      );
    }
  }

  async function exitPresentationFullscreen() {
    if (document.fullscreenElement !== wizardRef.current) {
      return true;
    }

    try {
      await document.exitFullscreen();
      return true;
    } catch (error) {
      console.error("Could not exit the discovery presentation.", error);
      setFullscreenError(
        "Full-screen mode could not close. Press Escape to return to the page.",
      );
      return false;
    }
  }

  function getSelectedOptions(id: QuestionId) {
    return selectedAnswers[id] ?? [];
  }

  function getAnswer(id: QuestionId) {
    return getSelectedOptions(id).join("; ").trim();
  }

  function getFeatureScopeAnswers() {
    const selectedFeatures = getSelectedOptions("first_version_features");
    const featureQuestion = questions?.find(
      (question) => question.id === "first_version_features",
    );
    const undecidedOption =
      featureQuestion?.options[featureQuestion.options.length - 1];

    return undecidedOption && selectedFeatures.includes(undecidedOption)
      ? []
      : selectedFeatures;
  }

  function buildProjectBrief() {
    const answersSummary = (questions ?? [])
      .map((question) => {
        const answer = getAnswer(question.id);
        return answer ? `- ${question.question}: ${answer}` : "";
      })
      .filter(Boolean)
      .join("\n");

    return answersSummary
      ? `${projectDescription.trim()}\n\nDiscovery answers:\n${answersSummary}`
      : projectDescription.trim();
  }

  function updateQuestionLanguage(event: ChangeEvent<HTMLSelectElement>) {
    const questionLanguage = event.currentTarget.value;
    if (!isQuestionLanguage(questionLanguage)) {
      return;
    }

    try {
      saveAppPreferences({ ...preferences, questionLanguage });
      setLanguageSaveError("");
    } catch (error) {
      setLanguageSaveError(
        error instanceof Error
          ? error.message
          : "Question language preference could not be saved.",
      );
    }
  }

  function getCurrentProjectDraft(): SavedProjectDraft | null {
    if (
      !questions ||
      questions.some((question) => !getAnswer(question.id))
    ) {
      return null;
    }

    const featureScopeAnswers = getFeatureScopeAnswers();
    const goalAnswer = getAnswer("primary_goal");
    const platformAnswer = getAnswer("platform_preference");

    return {
      title: planTitle.trim() || projectName.trim(),
      brief: planBrief.trim() || buildProjectBrief(),
      mode: "idea",
      projectType: getAnswer("project_type") || "Project",
      businessType: null,
      scope:
        planScope.length > 0
          ? planScope
          : featureScopeAnswers.length > 0
            ? featureScopeAnswers
            : [goalAnswer].filter(Boolean),
      stack: {
        frontend: platformAnswer || "To be decided",
        backend: "To be decided",
        database: "To be decided",
        services: "To be decided",
      },
      status: "planned",
      openQuestions: [
        `Confirm integrations and delivery details. Initial constraint notes: ${getAnswer("constraints") || "None provided."}`,
      ],
    };
  }

  async function generateQuestions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAuthLoaded || isGeneratingQuestions) {
      return;
    }

    setIsGeneratingQuestions(true);
    setFullscreenError("");
    setQuestionStatus("Connecting to Gemini...");
    setQuestionError("");
    setQuestions(null);
    const generationTimer = window.setTimeout(
      () =>
        setQuestionStatus(
          "Gemini is creating practical questions for your project...",
        ),
      4000,
    );
    const fallbackTimer = window.setTimeout(
      () =>
        setQuestionStatus(
          "Still working. If Gemini is overloaded, the server will try a faster fallback model.",
        ),
      12000,
    );

    try {
      const response = await fetch("/api/ai/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: projectName.trim(),
          description: projectDescription.trim(),
          marketContext: marketContext.trim(),
          language: preferences.questionLanguage,
        }),
      });
      const result: unknown = await response.json();

      if (isRecord(result) && isAiUsage(result.usage)) {
        setAiRemaining(result.usage.remaining);
      }

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "AI discovery questions could not be generated."),
        );
      }
      if (
        !isRecord(result) ||
        !isQuestionSet(result.questions) ||
        !isAiUsage(result.usage)
      ) {
        throw new Error("Gemini returned an invalid question set. Please try again.");
      }

      const questionsById = new Map(
        result.questions.map((question) => [question.id, question]),
      );
      setQuestions(
        QUESTION_IDS.map((id) => questionsById.get(id) as GeneratedQuestion),
      );
      setSelectedAnswers({});
      setQuestionIndex(0);
      setQuestionDirection("forward");
      setPlanTitle(projectName.trim());
      setPlanBrief("");
      setPlanScope([]);
      setAiSuggestion(null);
      setAiError("");
      setAiStatus("");
      setChatMessages([]);
      setChatError("");
      setSavedProjectId(isProjectId(draftId) ? draftId : null);
      setSaveStatus("");
      setSaveError("");
    } catch (error) {
      setQuestionError(
        error instanceof Error
          ? error.message
          : "AI discovery questions could not be generated.",
      );
    } finally {
      window.clearTimeout(generationTimer);
      window.clearTimeout(fallbackTimer);
      setQuestionStatus("");
      setIsGeneratingQuestions(false);
    }
  }

  function selectAnswer(question: GeneratedQuestion, option: string) {
    setSelectedAnswers((previous) => {
      const currentAnswers = previous[question.id] ?? [];
      let nextAnswers: string[];

      if (!MULTI_SELECT_QUESTION_IDS.has(question.id)) {
        nextAnswers = [option];
      } else {
        const undecidedOption =
          question.options[question.options.length - 1];
        if (option === undecidedOption) {
          nextAnswers = currentAnswers.includes(option) ? [] : [option];
        } else {
          const selectedChoices = currentAnswers.filter(
            (answer) => answer !== undecidedOption,
          );
          nextAnswers = selectedChoices.includes(option)
            ? selectedChoices.filter((answer) => answer !== option)
            : [...selectedChoices, option];
        }
      }

      return {
        ...previous,
        [question.id]: nextAnswers,
      };
    });
    setSaveStatus("");
    setSaveError("");
  }

  function finishQuestions() {
    const featureScopeAnswers = getFeatureScopeAnswers();
    const goalAnswer = getAnswer("primary_goal");
    setPlanTitle(projectName.trim());
    setPlanBrief(buildProjectBrief());
    setPlanScope(
      featureScopeAnswers.length > 0
        ? featureScopeAnswers
        : [goalAnswer].filter(Boolean),
    );
    setQuestionIndex(questions?.length ?? 0);
  }

  async function goToPreviousQuestion() {
    if (questionIndex > 0) {
      setQuestionDirection("backward");
      setQuestionIndex((index) => index - 1);
      return;
    }

    if (!(await exitPresentationFullscreen())) {
      return;
    }

    setQuestions(null);
    setSelectedAnswers({});
  }

  function goToNextQuestion() {
    if (!currentQuestion || !getAnswer(currentQuestion.id)) {
      return;
    }

    if (questionIndex === (questions?.length ?? 0) - 1) {
      finishQuestions();
    } else {
      setQuestionDirection("forward");
      setQuestionIndex((index) => index + 1);
    }
  }

  async function generateAiPlanSuggestions() {
    const project = getCurrentProjectDraft();
    if (!project || isGeneratingAiPlan) {
      setAiError("Complete the generated questions before requesting suggestions.");
      return;
    }

    setIsGeneratingAiPlan(true);
    setAiError("");
    setAiStatus("Connecting to Gemini...");
    setAiSuggestion(null);
    const generationTimer = window.setTimeout(
      () => setAiStatus("Gemini is improving the brief and first-version scope..."),
      4000,
    );
    const fallbackTimer = window.setTimeout(
      () =>
        setAiStatus(
          "Still working. If Gemini is overloaded, the server will try a faster fallback model.",
        ),
      12000,
    );

    try {
      const response = await fetch("/api/ai/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project }),
      });
      const result: unknown = await response.json();

      if (isRecord(result) && isAiUsage(result.usage)) {
        setAiRemaining(result.usage.remaining);
      }
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "AI plan suggestions could not be generated."),
        );
      }
      if (
        !isRecord(result) ||
        !isAiPlanSuggestion(result.suggestion) ||
        !isAiUsage(result.usage)
      ) {
        throw new Error("Gemini returned an invalid project-plan suggestion.");
      }

      setAiSuggestion(result.suggestion);
      setAiStatus("Suggestions are ready. Review them before applying.");
    } catch (error) {
      setAiStatus("");
      setAiError(
        error instanceof Error
          ? error.message
          : "AI plan suggestions could not be generated.",
      );
    } finally {
      window.clearTimeout(generationTimer);
      window.clearTimeout(fallbackTimer);
      setIsGeneratingAiPlan(false);
    }
  }

  function applyAiPlanSuggestions() {
    if (!aiSuggestion) {
      return;
    }

    setPlanTitle(aiSuggestion.title);
    setPlanBrief(aiSuggestion.brief);
    setPlanScope(aiSuggestion.scope);
    setAiSuggestion(null);
    setAiStatus("Suggestions applied. Review and edit the plan before saving.");
    setSaveStatus("");
    setSaveError("");
  }

  async function sendChatMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = chatInput.trim();
    const project = getCurrentProjectDraft();
    if (!content || !project || isSendingChat) {
      return;
    }

    const conversation = [...chatMessages, { role: "user" as const, content }];
    setChatMessages(conversation);
    setChatInput("");
    setChatError("");
    setIsSendingChat(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project, messages: conversation.slice(-12) }),
      });
      const result: unknown = await response.json();

      if (isRecord(result) && isAiUsage(result.usage)) {
        setAiRemaining(result.usage.remaining);
      }
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "The project assistant could not respond."),
        );
      }
      if (
        !isRecord(result) ||
        typeof result.message !== "string" ||
        result.message.trim().length === 0
      ) {
        throw new Error("Gemini returned an invalid chat response.");
      }

      setChatMessages([
        ...conversation,
        { role: "assistant", content: result.message.trim() },
      ]);
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "The project assistant could not respond.",
      );
    } finally {
      setIsSendingChat(false);
    }
  }

  async function saveCurrentProject() {
    if (!isAuthLoaded) {
      setSaveError("Your account is still loading. Please try saving again.");
      return;
    }

    const project = getCurrentProjectDraft();
    if (!project) {
      setSaveError("Complete the generated questions before saving.");
      return;
    }

    setIsSavingProject(true);
    setSaveError("");
    setSaveStatus(isSignedIn ? "Saving to your account..." : "Saving...");
    try {
      const savedProject = isSignedIn
        ? await saveSyncedProject(project, savedProjectId ?? undefined)
        : saveProject(project, savedProjectId ?? undefined);
      setSavedProjectId(savedProject.id);
      setSaveStatus(
        isSignedIn
          ? "Project synced to your account."
          : "Project saved in this browser.",
      );
    } catch (error) {
      setSaveStatus("");
      setSaveError(
        error instanceof Error
          ? error.message
          : "The project could not be saved.",
      );
    } finally {
      setIsSavingProject(false);
    }
  }

  function downloadPlanPdf() {
    const project = getCurrentProjectDraft();
    if (!project) {
      setPdfStatus("Complete the generated questions before exporting.");
      return;
    }

    const pdf = new jsPDF({ format: "a4", unit: "pt" });
    const margin = 52;
    const pageHeight = pdf.internal.pageSize.getHeight();
    let cursorY = margin;

    function writeText(text: string, size: number, bold = false) {
      pdf.setFont("helvetica", bold ? "bold" : "normal");
      pdf.setFontSize(size);
      const lines = pdf.splitTextToSize(
        text,
        pdf.internal.pageSize.getWidth() - margin * 2,
      );
      const lineHeight = size * 1.4;

      for (const line of lines) {
        if (cursorY + lineHeight > pageHeight - margin) {
          pdf.addPage();
          cursorY = margin;
        }
        pdf.text(line, margin, cursorY);
        cursorY += lineHeight;
      }
      cursorY += 8;
    }

    pdf.setProperties({
      title: project.title,
      subject: "Project plan draft",
      author: "ProjectPlanner",
    });
    writeText(project.title, 22, true);
    writeText("Project brief", 13, true);
    writeText(project.brief, 10);
    writeText("First-version scope", 13, true);
    project.scope.forEach((item) => writeText(`- ${item}`, 10));
    writeText("Project type and platform", 13, true);
    writeText(`Project type: ${project.projectType}`, 10);
    writeText(`Platform preference: ${project.stack.frontend}`, 10);
    writeText("Still to clarify", 13, true);
    project.openQuestions.forEach((item) => writeText(`- ${item}`, 10));

    const filename =
      project.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "project-plan";
    pdf.save(`${filename}.pdf`);
    setPdfStatus("Your project plan PDF download has started.");
  }

  async function startOver() {
    if (!(await exitPresentationFullscreen())) {
      return;
    }

    setFullscreenError("");
    setProjectName("");
    setProjectDescription("");
    setMarketContext("");
    setQuestions(null);
    setQuestionIndex(0);
    setQuestionDirection("forward");
    setSelectedAnswers({});
    setIsGeneratingQuestions(false);
    setQuestionStatus("");
    setQuestionError("");
    setAiRemaining(null);
    setPlanTitle("");
    setPlanBrief("");
    setPlanScope([]);
    setScopeDraft("");
    setAiSuggestion(null);
    setAiError("");
    setAiStatus("");
    setChatMessages([]);
    setChatInput("");
    setChatError("");
    setSavedProjectId(null);
    setSaveStatus("");
    setSaveError("");
    setPdfStatus("");
  }

  const currentDraft = getCurrentProjectDraft();
  const progressValue =
    questions && questions.length > 0
      ? isReview
        ? 100
        : Math.round(((questionIndex + 1) / questions.length) * 100)
      : 0;
  const aiShowcaseStatus = isGeneratingQuestions
    ? questionStatus || "Preparing your discovery..."
    : isGeneratingAiPlan
      ? aiStatus || "Refining your project plan..."
      : isSendingChat
        ? "Thinking through your project..."
        : isReview
          ? "Your discovery is ready to shape into a plan"
          : questions
            ? "Discovery in progress"
            : projectName.trim() || projectDescription.trim()
              ? "Ready to explore your idea"
              : "Ready for your next idea";
  const completedPlanningStage = isReview ? 2 : questions ? 1 : 0;
  const isAiWorking =
    isGeneratingQuestions || isGeneratingAiPlan || isSendingChat;

  return (
    <div className={styles.experience}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Project discovery / Gemini assisted</p>
          <h1>Turn your project idea into a plan.</h1>
          <p className={styles.pageDescription}>
            Start with the project name and a short description. Gemini will
            create a tailored set of questions, then help discuss this project.
          </p>
        </div>
        <AiPlanningShowcase
          status={aiShowcaseStatus}
          isWorking={isAiWorking}
          completedStage={completedPlanningStage}
        />
        <p className={styles.memoryNote}>
          <span className={styles.memoryDot} aria-hidden="true" />
          {saveStatus || "Your answers stay in this page until you save"}
        </p>
      </header>

      <section
        className={styles.wizard}
        aria-label="Guided project discovery"
        ref={wizardRef}
      >
        {questions ? (
          <div className={styles.progressArea}>
            <div className={styles.progressTopline}>
              <p className={styles.questionEyebrow}>
                {isReview ? "Discovery complete" : "Guided discovery"}
              </p>
              <div className={styles.progressActions}>
                <p className={styles.progressCount}>
                  {isReview
                    ? "Review and discuss"
                    : `${String(questionIndex + 1).padStart(2, "0")} / ${String(questions.length).padStart(2, "0")}`}
                </p>
                <button
                  className={styles.presentationButton}
                  type="button"
                  aria-pressed={isPresentationFullscreen}
                  onClick={() => void togglePresentationFullscreen()}
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M7.5 3.5h-4v4m9-4h4v4m0 5v4h-4m-5 0h-4v-4"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span>
                    {isPresentationFullscreen
                      ? "Exit full screen"
                      : "Present full screen"}
                  </span>
                </button>
              </div>
            </div>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="Discovery progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressValue}
            >
              {questions.map((question, index) => (
                <span
                  className={`${styles.progressSegment} ${
                    isReview || index < questionIndex
                      ? styles.progressSegmentComplete
                      : ""
                  } ${
                    !isReview && index === questionIndex
                      ? styles.progressSegmentCurrent
                      : ""
                  }`}
                  key={question.id}
                />
              ))}
            </div>
            <p className={styles.pathNote}>
              One Gemini request generated this question set. Your answers
              provide context for the project-only chat.
            </p>
            {fullscreenError ? (
              <p className={styles.fullscreenError} role="alert">
                {fullscreenError}
              </p>
            ) : null}
          </div>
        ) : null}

        {aiRemaining === 0 ? (
          <AiCreditRequestPanel
            isSignedIn={Boolean(isSignedIn)}
            setAiRemaining={setAiRemaining}
          />
        ) : null}

        {!questions ? (
          <form
            className={styles.question}
            onSubmit={generateQuestions}
            aria-labelledby="project-intro-title"
          >
            <div className={styles.questionHeading}>
              <p className={styles.questionEyebrow}>Start with your idea</p>
              <h2 id="project-intro-title">What are you planning to build?</h2>
              <p>
                Share what it should do and who it serves. Gemini will ask
                practical questions about users, first-release features, and
                launch decisions.
              </p>
            </div>
            <div className={styles.projectIntroFields}>
              {isLoadingDraft ? (
                <p className={styles.aiPending} role="status">
                  Loading your saved idea...
                </p>
              ) : null}
              {draftLoadError ? (
                <p className={styles.aiError} role="alert">
                  {draftLoadError}
                </p>
              ) : null}
              <label className={styles.planField}>
                <span>Project name</span>
                <input
                  className={styles.planTextInput}
                  type="text"
                  autoComplete="off"
                  maxLength={120}
                  required
                  disabled={isLoadingDraft}
                  value={projectName}
                  onChange={(event) => setProjectName(event.currentTarget.value)}
                  placeholder="For example, Local bakery website"
                />
              </label>
              <label className={styles.planField}>
                <span>Short description and purpose</span>
                <textarea
                  className={styles.planTextarea}
                  rows={4}
                  maxLength={2000}
                  required
                  disabled={isLoadingDraft}
                  value={projectDescription}
                  onChange={(event) =>
                    setProjectDescription(event.currentTarget.value)
                  }
                  placeholder="What is the project for, and who will use it?"
                />
              </label>
              <label className={styles.planField}>
                <span>Target location or market (optional)</span>
                <input
                  className={styles.planTextInput}
                  type="text"
                  autoComplete="off"
                  maxLength={160}
                  disabled={isLoadingDraft}
                  value={marketContext}
                  onChange={(event) =>
                    setMarketContext(event.currentTarget.value)
                  }
                  placeholder="For example, Pune, India; English and Marathi"
                />
                <span className={styles.fieldHelpText}>
                  Add a country, city, language, or local way customers pay or
                  receive the service. Leave blank if undecided.
                </span>
              </label>
              <label className={styles.planField}>
                <span>Question language</span>
                <select
                  className={styles.planTextInput}
                  value={preferences.questionLanguage}
                  onChange={updateQuestionLanguage}
                  disabled={isLoadingDraft || isGeneratingQuestions}
                  aria-describedby="question-language-help"
                >
                  <option value="english">English</option>
                  <option value="hindi">Hindi</option>
                  <option value="gujarati">Gujarati</option>
                </select>
                <span
                  className={styles.fieldHelpText}
                  id="question-language-help"
                >
                  Saved automatically and used for all generated questions and
                  answer options.
                </span>
              </label>
              {languageSaveError ? (
                <p className={styles.aiError} role="alert">
                  {languageSaveError}
                </p>
              ) : null}
              <p className={styles.aiPrivacyNote}>
                Selecting “Generate questions” sends your project name,
                description, and any location or market context you provide to
                Google Gemini, along with your selected question language.
                Google may use data submitted through its free tier to improve
                its products. Avoid sensitive or confidential details. The
                project chatbot and optional plan suggestions will also send
                your answers to Gemini when you use them.
              </p>
              <button
                className={styles.continueButton}
                type="submit"
                disabled={
                  !isAuthLoaded ||
                  isLoadingDraft ||
                  isGeneratingQuestions ||
                  projectName.trim().length === 0 ||
                  projectDescription.trim().length === 0
                }
              >
                {isGeneratingQuestions
                  ? "Generating your questions..."
                  : "Generate questions with Gemini"}
                <span aria-hidden="true">→</span>
              </button>
              {isGeneratingQuestions && (
                <p className={styles.aiPending} role="status" aria-live="polite">
                  <span className={styles.aiSpinner} aria-hidden="true" />
                  {questionStatus}
                </p>
              )}
              {questionError && (
                <p className={styles.aiError} role="alert">
                  {questionError}
                </p>
              )}
              {aiRemaining !== null && (
                <p className={styles.aiUsageNote} aria-live="polite">
                  {aiRemaining} AI{" "}
                  {aiRemaining === 1 ? "request" : "requests"} remaining today.
                  Each chatbot message also uses one request.
                </p>
              )}
            </div>
          </form>
        ) : isReview ? (
          <section className={styles.planPreview} aria-labelledby="review-title">
            <div className={styles.planHeader}>
              <div>
                <p className={styles.questionEyebrow}>AI-generated discovery</p>
                <h2 id="review-title" ref={stepHeadingRef} tabIndex={-1}>
                  Review your project details
                </h2>
                <p className={styles.reviewIntro}>
                  Review the answers, save the draft, or discuss this project
                  with the project-only Gemini assistant.
                </p>
              </div>
              <span className={styles.unsavedBadge}>
                {savedProjectId ? "Saved" : "Draft"}
              </span>
            </div>

            <label className={styles.planField}>
              <span>Project name</span>
              <input
                className={styles.planTextInput}
                maxLength={240}
                value={planTitle}
                onChange={(event) => setPlanTitle(event.currentTarget.value)}
              />
            </label>
            <label className={styles.planField}>
              <span>Project description and discovery answers</span>
              <textarea
                className={styles.planTextarea}
                rows={7}
                maxLength={20000}
                value={planBrief}
                onChange={(event) => setPlanBrief(event.currentTarget.value)}
              />
            </label>

            <section className={styles.planSection} aria-labelledby="scope-title">
              <div className={styles.planSectionHeading}>
                <div>
                  <p className={styles.questionEyebrow}>First version</p>
                  <h3 id="scope-title">Selected scope</h3>
                </div>
                <span>{planScope.length} selected</span>
              </div>
              <div className={styles.planScopeList}>
                {planScope.map((item) => (
                  <label className={styles.planScopeChoice} key={item}>
                    <input
                      type="checkbox"
                      checked
                      onChange={() =>
                        setPlanScope(planScope.filter((scope) => scope !== item))
                      }
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
              <div className={styles.addScopeRow}>
                <input
                  className={styles.planTextInput}
                  maxLength={200}
                  value={scopeDraft}
                  onChange={(event) => setScopeDraft(event.currentTarget.value)}
                  placeholder="Add a first-version feature"
                  aria-label="New first-version feature"
                />
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={() => {
                    const item = scopeDraft.trim();
                    if (item && !planScope.includes(item)) {
                      setPlanScope([...planScope, item]);
                      setScopeDraft("");
                    }
                  }}
                >
                  Add feature
                </button>
              </div>
            </section>

            <dl className={styles.reviewList}>
              <div className={styles.reviewRow}>
                <dt>Project type</dt>
                <dd>{getAnswer("project_type")}</dd>
              </div>
              {questions.map((question) => (
                <div className={styles.reviewRow} key={question.id}>
                  <dt>{question.question}</dt>
                  <dd>{getAnswer(question.id)}</dd>
                </div>
              ))}
            </dl>

            <section className={styles.aiAssist} aria-labelledby="ai-plan-title">
              <div>
                <p className={styles.questionEyebrow}>Optional AI assist</p>
                <h3 id="ai-plan-title">Improve the project plan</h3>
                <p>
                  Gemini will use this project draft to suggest a clearer brief
                  and scope. The suggestion remains editable and is never
                  applied without your review.
                </p>
              </div>
              <button
                className={styles.secondaryButton}
                type="button"
                disabled={isGeneratingAiPlan}
                onClick={generateAiPlanSuggestions}
              >
                {isGeneratingAiPlan ? "Generating..." : "Suggest plan improvements"}
              </button>
              {isGeneratingAiPlan && (
                <p className={styles.aiPending} role="status" aria-live="polite">
                  <span className={styles.aiSpinner} aria-hidden="true" />
                  {aiStatus}
                </p>
              )}
            </section>
            {aiRemaining !== null && (
              <p className={styles.aiUsageNote} aria-live="polite">
                {aiRemaining} AI{" "}
                {aiRemaining === 1 ? "request" : "requests"} remaining today.
              </p>
            )}
            {aiError && (
              <p className={styles.aiError} role="alert">
                {aiError}
              </p>
            )}
            {aiStatus && !isGeneratingAiPlan && (
              <p className={styles.aiUsageNote} role="status">
                {aiStatus}
              </p>
            )}
            {aiSuggestion && (
              <section className={styles.aiSuggestion} aria-label="AI plan suggestion">
                <h3>Review these suggestions</h3>
                <dl>
                  <div>
                    <dt>Suggested title</dt>
                    <dd>{aiSuggestion.title}</dd>
                  </div>
                  <div>
                    <dt>Suggested brief</dt>
                    <dd>{aiSuggestion.brief}</dd>
                  </div>
                  <div>
                    <dt>Suggested scope</dt>
                    <dd>
                      <ul>
                        {aiSuggestion.scope.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </dl>
                <div className={styles.aiSuggestionActions}>
                  <button
                    className={styles.continueButton}
                    type="button"
                    onClick={applyAiPlanSuggestions}
                  >
                    Apply suggestions
                  </button>
                  <button
                    className={styles.textButton}
                    type="button"
                    onClick={() => setAiSuggestion(null)}
                  >
                    Discard
                  </button>
                </div>
              </section>
            )}

            <section className={styles.chatPanel} aria-labelledby="project-chat-title">
              <div className={styles.chatHeader}>
                <div>
                  <p className={styles.questionEyebrow}>Project-only assistant</p>
                  <h3 id="project-chat-title">Discuss this project</h3>
                  <p>
                    Ask about its requirements, features, users, design, or next
                    steps. The assistant is instructed to decline unrelated
                    personal or general-purpose requests.
                  </p>
                </div>
              </div>
              <div
                className={styles.chatTranscript}
                aria-live="polite"
                aria-label="Project discussion"
              >
                {chatMessages.length === 0 ? (
                  <p className={styles.chatEmpty}>
                    Your discussion will appear here. For example: “What should
                    I build first?”
                  </p>
                ) : (
                  chatMessages.map((message, index) => (
                    <div
                      className={
                        message.role === "user"
                          ? styles.chatUserMessage
                          : styles.chatAssistantMessage
                      }
                      key={`${message.role}-${index}`}
                    >
                      <span>
                        {message.role === "user" ? "You" : "Project assistant"}
                      </span>
                      <p>{message.content}</p>
                    </div>
                  ))
                )}
              </div>
              <form className={styles.chatForm} onSubmit={sendChatMessage}>
                <label className={styles.planField}>
                  <span>Your project question</span>
                  <textarea
                    className={styles.planTextarea}
                    rows={2}
                    maxLength={2000}
                    value={chatInput}
                    onChange={(event) => setChatInput(event.currentTarget.value)}
                    placeholder="Ask something about this project..."
                  />
                </label>
                <button
                  className={styles.continueButton}
                  type="submit"
                  disabled={
                    isSendingChat ||
                    chatInput.trim().length === 0 ||
                    !currentDraft
                  }
                >
                  {isSendingChat ? "Thinking..." : "Send message"}
                </button>
              </form>
              {chatError && (
                <p className={styles.aiError} role="alert">
                  {chatError}
                </p>
              )}
              <p className={styles.reviewNote}>
                Each message uses one AI request and includes this project’s
                details and discussion history.
              </p>
            </section>

            <div className={styles.reviewActions}>
              <button
                className={styles.secondaryButton}
                type="button"
                onClick={() => {
                  setQuestionDirection("backward");
                  setQuestionIndex(questions.length - 1);
                }}
              >
                Review answers
              </button>
              <button
                className={styles.continueButton}
                type="button"
                disabled={isSavingProject}
                onClick={saveCurrentProject}
              >
                {isSavingProject
                  ? "Saving..."
                  : isSignedIn
                    ? "Save to my account"
                    : "Save in this browser"}
              </button>
              <button
                className={styles.secondaryButton}
                type="button"
                onClick={downloadPlanPdf}
              >
                Download PDF
              </button>
              {currentDraft ? (
                <a
                  className={styles.whatsappButton}
                  href={createWhatsAppShareUrl(currentDraft)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Share ${currentDraft.title} on WhatsApp, opens in a new tab`}
                >
                  Share on WhatsApp
                  <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              <button
                className={styles.textButton}
                type="button"
                onClick={startOver}
              >
                Start over
              </button>
            </div>
            <p className={styles.reviewNote}>
              WhatsApp opens a draft with the project description, features,
              technology, and open decisions. Review it before sending.
            </p>
            {(saveError || saveStatus) && (
              <p
                className={saveError ? styles.aiError : styles.reviewNote}
                role={saveError ? "alert" : "status"}
              >
                {saveError || saveStatus}
              </p>
            )}
            {pdfStatus && (
              <p className={styles.reviewNote} role="status">
                {pdfStatus}
              </p>
            )}
          </section>
        ) : currentQuestion ? (
          <section
            key={currentQuestion.id}
            className={`${styles.question} ${styles.questionSlide} ${
              questionDirection === "backward"
                ? styles.questionSlideBackward
                : styles.questionSlideForward
            } ${
              preferences.questionLanguage === "hindi"
                ? styles.hindiQuestion
                : preferences.questionLanguage === "gujarati"
                  ? styles.gujaratiQuestion
                  : ""
            }`}
            lang={
              preferences.questionLanguage === "hindi"
                ? "hi"
                : preferences.questionLanguage === "gujarati"
                  ? "gu"
                  : "en"
            }
            aria-labelledby="question-title"
          >
            <div className={styles.questionHeading}>
              <div className={styles.questionMeta}>
                <p className={styles.questionEyebrow}>
                  Question {String(questionIndex + 1).padStart(2, "0")}
                </p>
                <span className={styles.questionMode}>
                  {MULTI_SELECT_QUESTION_IDS.has(currentQuestion.id)
                    ? "Select multiple"
                    : "Choose one"}
                </span>
              </div>
              <h2
                id="question-title"
                ref={stepHeadingRef}
                tabIndex={-1}
              >
                {currentQuestion.question}
              </h2>
              <p>
                {MULTI_SELECT_QUESTION_IDS.has(currentQuestion.id)
                  ? "Select all that apply, or choose the final option if you have not decided yet."
                  : "Choose one option that best fits this project."}{" "}
                You can review your choices after the last question.
              </p>
            </div>
            <div className={styles.answerArea}>
              <div className={styles.choiceList}>
                {currentQuestion.options.map((option, index) => {
                  const selected = getSelectedOptions(
                    currentQuestion.id,
                  ).includes(option);
                  return (
                    <button
                      className={`${styles.singleChoice} ${styles.presentationChoice} ${
                        selected ? styles.selectedChoice : ""
                      }`}
                      type="button"
                      aria-pressed={selected}
                      style={{ animationDelay: `${index * 45}ms` }}
                      key={option}
                      onClick={() => selectAnswer(currentQuestion, option)}
                    >
                      <span className={styles.choiceOrdinal} aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className={styles.choiceCopy}>
                        <span className={styles.choiceTitle}>{option}</span>
                      </span>
                      <span className={styles.choiceState}>
                        {selected ? "Selected" : "Choose"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className={styles.questionFooter}>
              <button
                className={styles.secondaryButton}
                type="button"
                onClick={goToPreviousQuestion}
              >
                {questionIndex === 0 ? "Edit project details" : "Back"}
              </button>
              <button
                className={styles.continueButton}
                type="button"
                onClick={goToNextQuestion}
                disabled={!getAnswer(currentQuestion.id)}
              >
                {questionIndex === questions.length - 1
                  ? "Review project"
                  : "Continue"}
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </section>
        ) : null}
      </section>
    </div>
  );
}
