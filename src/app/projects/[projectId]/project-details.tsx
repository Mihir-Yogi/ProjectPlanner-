"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { NewProjectLink } from "@/components/new-project-link";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { useEffect, useState } from "react";
import { createWhatsAppShareUrl } from "@/lib/project-sharing";
import { normalizeProjectDraft } from "@/lib/project-schema";
import {
  getSavedProject,
  saveProject,
  type SavedProject,
} from "@/lib/project-storage";
import {
  getSyncedProject,
  saveSyncedProject,
} from "@/lib/project-sync";
import styles from "./project-details.module.css";

type ProjectDetailsProps = {
  projectId: string;
};

type StackField = keyof SavedProject["stack"];
type TechnologyField = Exclude<StackField, "services">;

const TECH_STACK_QUESTIONS: {
  field: StackField;
  title: string;
  prompt: string;
}[] = [
  {
    field: "frontend",
    title: "Frontend",
    prompt: "Which technology should people use to access this project?",
  },
  {
    field: "backend",
    title: "Backend / API",
    prompt: "How should the project handle server-side logic?",
  },
  {
    field: "database",
    title: "Database / storage",
    prompt: "Where should project data be stored?",
  },
  {
    field: "services",
    title: "Other services",
    prompt: "Which supporting services will the first version need?",
  },
];

const TECH_STACK_OPTIONS: Record<TechnologyField, string[]> = {
  frontend: [
    "Next.js (web)",
    "React Native (mobile)",
    "Flutter (mobile)",
    "Web + mobile",
    "Not decided yet",
  ],
  backend: [
    "Next.js API",
    "Node.js API",
    "Supabase",
    "Firebase",
    "No separate backend",
    "Not decided yet",
  ],
  database: [
    "PostgreSQL",
    "MongoDB",
    "Supabase (PostgreSQL)",
    "Firebase Firestore",
    "Browser storage only",
    "Not decided yet",
  ],
};

const SUPPORTING_SERVICE_OPTIONS = [
  "Authentication",
  "Payments",
  "Email and notifications",
  "File storage",
  "Analytics",
];

function isUndecided(value: string) {
  return ["to be decided", "not decided yet"].includes(
    value.trim().toLowerCase(),
  );
}

function normalizeTechnologyChoice(value: string) {
  const trimmedValue = value.trim();
  return !trimmedValue || isUndecided(trimmedValue)
    ? "Not decided yet"
    : trimmedValue;
}

function getServiceAnswers(value: string) {
  if (!value.trim() || isUndecided(value)) {
    return { selected: [], custom: "" };
  }

  const services = value
    .split(/[,;\n]/)
    .map((service) => service.trim())
    .filter(Boolean);

  return {
    selected: services.filter((service) =>
      SUPPORTING_SERVICE_OPTIONS.includes(service),
    ),
    custom: services
      .filter((service) => !SUPPORTING_SERVICE_OPTIONS.includes(service))
      .join(", "),
  };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "This project could not be loaded.";
}

export function ProjectDetails({ projectId }: ProjectDetailsProps) {
  const { isLoaded, isSignedIn } = useUser();
  const [project, setProject] = useState<SavedProject | null>(null);
  const [error, setError] = useState("");
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const [isStackWizardOpen, setIsStackWizardOpen] = useState(false);
  const [stackQuestionIndex, setStackQuestionIndex] = useState(0);
  const [stackDraft, setStackDraft] = useState<SavedProject["stack"] | null>(
    null,
  );
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [customServices, setCustomServices] = useState("");
  const [isSavingStack, setIsSavingStack] = useState(false);
  const [stackSaveError, setStackSaveError] = useState("");
  const [stackSaveStatus, setStackSaveStatus] = useState("");
  const isLoading = !isLoaded || loadedProjectId !== projectId;

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let active = true;

    async function loadProject() {
      setLoadedProjectId(null);
      try {
        const savedProject = isSignedIn
          ? await getSyncedProject(projectId)
          : getSavedProject(projectId);
        if (active) {
          setProject(savedProject);
          setError("");
          setIsStackWizardOpen(false);
          setStackSaveError("");
          setStackSaveStatus("");
        }
      } catch (loadError) {
        if (active) {
          setProject(null);
          setError(getErrorMessage(loadError));
        }
      } finally {
        if (active) {
          setLoadedProjectId(projectId);
        }
      }
    }

    void loadProject();
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, projectId]);

  function startTechStackQuestions() {
    if (!project) {
      return;
    }

    const serviceAnswers = getServiceAnswers(project.stack.services);
    setStackDraft({
      frontend: normalizeTechnologyChoice(project.stack.frontend),
      backend: normalizeTechnologyChoice(project.stack.backend),
      database: normalizeTechnologyChoice(project.stack.database),
      services: project.stack.services,
    });
    setSelectedServices(serviceAnswers.selected);
    setCustomServices(serviceAnswers.custom);
    setStackQuestionIndex(0);
    setStackSaveError("");
    setStackSaveStatus("");
    setIsStackWizardOpen(true);
  }

  function cancelTechStackQuestions() {
    setIsStackWizardOpen(false);
    setStackSaveError("");
  }

  async function saveTechStack() {
    if (!project || !stackDraft) {
      return;
    }

    setIsSavingStack(true);
    setStackSaveError("");

    try {
      const services = [
        ...selectedServices,
        ...customServices
          .split(/[,;\n]/)
          .map((service) => service.trim())
          .filter(Boolean),
      ];
      const draft = normalizeProjectDraft({
        ...project,
        stack: {
          frontend: normalizeTechnologyChoice(stackDraft.frontend),
          backend: normalizeTechnologyChoice(stackDraft.backend),
          database: normalizeTechnologyChoice(stackDraft.database),
          services: services.length > 0 ? services.join(", ") : "Not decided yet",
        },
      });
      const updatedProject = isSignedIn
        ? await saveSyncedProject(draft, project.id)
        : saveProject(draft, project.id);

      setProject(updatedProject);
      setStackSaveStatus("Technology stack updated.");
      setIsStackWizardOpen(false);
    } catch (saveError) {
      setStackSaveError(getErrorMessage(saveError));
    } finally {
      setIsSavingStack(false);
    }
  }

  if (isLoading) {
    return (
      <WorkspaceLoading variant="project" includeShell={false} />
    );
  }

  if (error) {
    return (
      <div className={styles.content}>
        <Link className={styles.backLink} href="/projects">
          Back to projects
        </Link>
        <p className={styles.error} role="alert">
          {error}
        </p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className={styles.content}>
        <Link className={styles.backLink} href="/projects">
          Back to projects
        </Link>
        <section className={styles.notFound}>
          <p className={styles.eyebrow}>Project not found</p>
          <h1>
            {isSignedIn
              ? "This saved project isn’t available in your account."
              : "This saved project isn’t available in this browser."}
          </h1>
          <p>
            {isSignedIn
              ? "Check that you’re signed in to the account that owns this project."
              : "It may have been cleared from browser storage or saved in a different browser."}
          </p>
        </section>
      </div>
    );
  }

  const updatedDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  }).format(new Date(project.updatedAt));
  const activeStackQuestion =
    TECH_STACK_QUESTIONS[stackQuestionIndex] ?? TECH_STACK_QUESTIONS[0];
  const hasUndecidedTechStack = Object.values(project.stack).some(isUndecided);

  return (
    <div className={styles.content}>
      <Link className={styles.backLink} href="/projects">
        Back to projects
      </Link>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>
            {project.mode === "client" ? "Client project" : "Personal idea"} ·
            Saved project
          </p>
          <h1>{project.title}</h1>
          <p className={styles.pageDescription}>{project.brief}</p>
        </div>
        <p className={styles.savedLabel}>
          {isSignedIn ? "Synced to your account" : "Saved in this browser"}
        </p>
      </header>

      <p className={styles.updatedDate}>Last saved {updatedDate}</p>

      <section className={styles.detailSection} aria-labelledby="scope-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>01 / Scope</p>
          <h2 id="scope-heading">First-version features</h2>
        </div>
        {project.scope.length > 0 ? (
          <ul className={styles.featureList}>
            {project.scope.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        ) : (
          <p className={styles.emptyNote}>No features have been selected yet.</p>
        )}
      </section>

      <section className={styles.detailSection} aria-labelledby="stack-heading">
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>02 / Technology</p>
          <h2 id="stack-heading">Selected stack</h2>
        </div>
        <dl className={styles.stackList}>
          <div>
            <dt>Project type</dt>
            <dd>{project.projectType}</dd>
          </div>
          {project.businessType && (
            <div>
              <dt>Business type</dt>
              <dd>{project.businessType}</dd>
            </div>
          )}
          <div>
            <dt>Frontend</dt>
            <dd>{project.stack.frontend}</dd>
          </div>
          <div>
            <dt>Backend / API</dt>
            <dd>{project.stack.backend}</dd>
          </div>
          <div>
            <dt>Database / storage</dt>
            <dd>{project.stack.database}</dd>
          </div>
          <div>
            <dt>Other services</dt>
            <dd>{project.stack.services}</dd>
          </div>
        </dl>
        <div className={styles.stackDecision}>
          <p>
            {hasUndecidedTechStack
              ? "Some technology choices are still open. Answer a few questions to complete the stack."
              : "You can revisit these questions any time to update the technology stack."}
          </p>
          <button
            className={styles.stackDecisionButton}
            type="button"
            aria-expanded={isStackWizardOpen}
            aria-controls="tech-stack-questionnaire"
            disabled={isSavingStack}
            onClick={
              isStackWizardOpen
                ? cancelTechStackQuestions
                : startTechStackQuestions
            }
          >
            {isStackWizardOpen
              ? "Close questions"
              : hasUndecidedTechStack
                ? "Continue to decide tech stack"
                : "Update tech stack"}
          </button>
          {stackSaveStatus && (
            <p className={styles.stackStatus} role="status">
              {stackSaveStatus}
            </p>
          )}
          {isStackWizardOpen && stackDraft && (
            <div
              className={styles.stackWizard}
              id="tech-stack-questionnaire"
              aria-labelledby="tech-stack-question-title"
            >
              <p className={styles.stackProgress}>
                Question {stackQuestionIndex + 1} of{" "}
                {TECH_STACK_QUESTIONS.length} · {activeStackQuestion.title}
              </p>
              <h3 id="tech-stack-question-title">
                {activeStackQuestion.prompt}
              </h3>
              <p className={styles.stackQuestionHelp}>
                Choose an option or enter your own. You can leave it undecided
                and update the project later.
              </p>
              {activeStackQuestion.field === "services" ? (
                <>
                  <fieldset className={styles.stackChoices}>
                    <legend>Choose all that apply</legend>
                    {SUPPORTING_SERVICE_OPTIONS.map((service) => (
                      <label className={styles.stackChoice} key={service}>
                        <input
                          type="checkbox"
                          checked={selectedServices.includes(service)}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setSelectedServices((current) =>
                              checked
                                ? [...new Set([...current, service])]
                                : current.filter((value) => value !== service),
                            );
                          }}
                        />
                        <span>{service}</span>
                      </label>
                    ))}
                    <label className={styles.stackChoice}>
                      <input
                        type="checkbox"
                        checked={
                          selectedServices.length === 0 &&
                          customServices.trim().length === 0
                        }
                        onChange={(event) => {
                          if (event.target.checked) {
                            setSelectedServices([]);
                            setCustomServices("");
                          }
                        }}
                      />
                      <span>Not decided yet</span>
                    </label>
                  </fieldset>
                  <label className={styles.stackCustomChoice}>
                    Other services
                    <input
                      type="text"
                      value={customServices}
                      placeholder="Separate multiple services with commas"
                      onChange={(event) =>
                        setCustomServices(event.target.value)
                      }
                    />
                  </label>
                </>
              ) : (
                <>
                  <fieldset className={styles.stackChoices}>
                    <legend>Choose one</legend>
                    {(() => {
                      const field = activeStackQuestion.field;
                      const currentValue = project.stack[field];
                      const options = TECH_STACK_OPTIONS[field];
                      const choices =
                        currentValue.trim() &&
                        !isUndecided(currentValue) &&
                        !options.includes(currentValue)
                          ? [currentValue, ...options]
                          : options;

                      return choices.map((choice) => (
                        <label className={styles.stackChoice} key={choice}>
                          <input
                            type="radio"
                            name={`tech-stack-${field}`}
                            value={choice}
                            checked={stackDraft[field] === choice}
                            onChange={(event) =>
                              setStackDraft((current) =>
                                current
                                  ? { ...current, [field]: event.target.value }
                                  : current,
                              )
                            }
                          />
                          <span>
                            {choice === currentValue &&
                            !options.includes(choice)
                              ? `Keep current: ${choice}`
                              : choice}
                          </span>
                        </label>
                      ));
                    })()}
                  </fieldset>
                  <label className={styles.stackCustomChoice}>
                    Or enter another technology
                    <input
                      type="text"
                      value={
                        stackDraft[activeStackQuestion.field] ===
                          project.stack[activeStackQuestion.field] ||
                        TECH_STACK_OPTIONS[
                          activeStackQuestion.field
                        ].includes(stackDraft[activeStackQuestion.field])
                          ? ""
                          : stackDraft[activeStackQuestion.field]
                      }
                      placeholder="Enter a technology or keep the current value"
                      onChange={(event) => {
                        const field = activeStackQuestion.field;
                        const value = event.target.value;
                        setStackDraft((current) =>
                          current ? { ...current, [field]: value } : current,
                        );
                      }}
                    />
                  </label>
                </>
              )}
              {stackSaveError && (
                <p className={styles.error} role="alert">
                  {stackSaveError}
                </p>
              )}
              <div className={styles.stackWizardActions}>
                <div>
                  {stackQuestionIndex > 0 && (
                    <button
                      className={styles.stackWizardSecondary}
                      type="button"
                      disabled={isSavingStack}
                      onClick={() =>
                        setStackQuestionIndex((current) =>
                          Math.max(current - 1, 0),
                        )
                      }
                    >
                      Back
                    </button>
                  )}
                </div>
                <div className={styles.stackWizardEndActions}>
                  <button
                    className={styles.stackWizardSecondary}
                    type="button"
                    disabled={isSavingStack}
                    onClick={cancelTechStackQuestions}
                  >
                    Cancel
                  </button>
                  <button
                    className={styles.stackWizardPrimary}
                    type="button"
                    disabled={isSavingStack}
                    onClick={() => {
                      if (
                        stackQuestionIndex <
                        TECH_STACK_QUESTIONS.length - 1
                      ) {
                        setStackQuestionIndex((current) => current + 1);
                      } else {
                        void saveTechStack();
                      }
                    }}
                  >
                    {isSavingStack
                      ? "Updating..."
                      : stackQuestionIndex < TECH_STACK_QUESTIONS.length - 1
                        ? "Continue"
                        : "Update project"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section
        className={styles.detailSection}
        aria-labelledby="open-questions-heading"
      >
        <div className={styles.sectionHeading}>
          <p className={styles.eyebrow}>03 / Next decisions</p>
          <h2 id="open-questions-heading">Still to clarify</h2>
        </div>
        {project.openQuestions.length > 0 ? (
          <ul className={styles.questionList}>
            {project.openQuestions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        ) : (
          <p className={styles.emptyNote}>
            No open discovery questions. Confirm the plan with the project
            owner before work begins.
          </p>
        )}
      </section>

      <div className={styles.actions}>
        <NewProjectLink className={styles.primaryAction}>
          Start a new project
        </NewProjectLink>
        <a
          className={styles.whatsappAction}
          href={createWhatsAppShareUrl(project)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share ${project.title} on WhatsApp, opens in a new tab`}
        >
          Share on WhatsApp
          <span aria-hidden="true">↗</span>
        </a>
      </div>
      <p className={styles.shareNote}>
        WhatsApp opens a draft with these project details. Review it and press
        Send to share.
      </p>
    </div>
  );
}
