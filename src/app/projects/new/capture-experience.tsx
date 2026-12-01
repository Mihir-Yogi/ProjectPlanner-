"use client";

import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { SavedProjectDraft } from "@/lib/project-schema";
import { saveProject } from "@/lib/project-storage";
import { saveSyncedProject } from "@/lib/project-sync";
import styles from "./page.module.css";

export function CaptureExperience() {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const nameError = nameTouched && projectName.trim().length === 0;

  async function handleSaveIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameTouched(true);
    setSaveError("");

    if (!isLoaded || isSaving || projectName.trim().length === 0) {
      return;
    }

    const project: SavedProjectDraft = {
      title: projectName.trim(),
      brief: projectDescription.trim(),
      status: "draft",
      mode: "idea",
      projectType: "Project",
      businessType: null,
      scope: [],
      stack: {
        frontend: "To be decided",
        backend: "To be decided",
        database: "To be decided",
        services: "To be decided",
      },
      openQuestions: [],
    };

    setIsSaving(true);
    try {
      if (isSignedIn) {
        await saveSyncedProject(project);
      } else {
        saveProject(project);
      }

      router.push("/projects");
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "The idea could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className={styles.captureLayout}>
      <section className={styles.introPanel} aria-labelledby="capture-title">
        <div>
          <p className={styles.eyebrow}>Quick capture</p>
          <h1 id="capture-title">Catch the idea while it is clear.</h1>
          <p className={styles.introText}>
            Start with a name. Add a little context while the idea is fresh.
          </p>
        </div>

        <div className={styles.stepNote}>
          <span className={styles.stepNumber} aria-hidden="true">
            01
          </span>
          <div>
            <p className={styles.stepLabel}>Step 01</p>
            <p className={styles.stepCopy}>
              Keep it rough. You can add detail as you work through the
              questions.
            </p>
          </div>
        </div>
      </section>

      <form className={styles.captureForm} onSubmit={handleSaveIdea}>
        <div className={styles.formHeading}>
          <p className={styles.eyebrow}>First, the basics</p>
          <h2>Shape the first note</h2>
          <p>Only the project name is required.</p>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="project-name">
            Project name <span>Required</span>
          </label>
          <input
            id="project-name"
            name="projectName"
            type="text"
            placeholder="Give your idea a name"
            maxLength={120}
            value={projectName}
            onChange={(event) => setProjectName(event.target.value)}
            onBlur={() => setNameTouched(true)}
            aria-invalid={nameError}
            aria-describedby={
              nameError
                ? "project-name-hint project-name-error"
                : "project-name-hint"
            }
            required
          />
          <p className={styles.fieldHint} id="project-name-hint">
            A short working title is enough.
          </p>
          {nameError && (
            <p
              className={styles.fieldError}
              id="project-name-error"
              role="alert"
            >
              Enter a project name to continue.
            </p>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="project-description">
            Short description <span>Optional</span>
          </label>
          <textarea
            id="project-description"
            name="description"
            placeholder="What are you imagining?"
            rows={4}
            maxLength={2000}
            value={projectDescription}
            onChange={(event) =>
              setProjectDescription(event.currentTarget.value)
            }
          />
          <p className={styles.fieldHint}>
            You can add the details and scope later.
          </p>
        </div>

        <div className={styles.saveArea}>
          <button
            className={styles.saveButton}
            type="submit"
            disabled={
              !isLoaded || isSaving || projectName.trim().length === 0
            }
            aria-describedby="save-note"
          >
            {isSaving ? "Saving idea..." : "Save idea"}
          </button>
          <p className={styles.saveNote} id="save-note" aria-live="polite">
            {isLoaded
              ? "Save a draft now and continue planning from Projects later."
              : "Preparing to save your idea..."}
          </p>
        </div>
        {saveError ? (
          <p className={styles.fieldError} role="alert">
            {saveError}
          </p>
        ) : null}
      </form>
    </div>
  );
}
