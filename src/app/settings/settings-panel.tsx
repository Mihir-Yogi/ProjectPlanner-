"use client";

import { useEffect, useState } from "react";
import { useAppPreferences } from "@/components/app-preferences";
import {
  saveAppPreferences,
  type ProjectStartPreference,
  type ThemePreference,
} from "@/lib/app-preferences";
import {
  clearSavedProjects,
  getSavedProjects,
} from "@/lib/project-storage";
import styles from "./settings-panel.module.css";

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Use system setting" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const projectStartOptions: {
  value: ProjectStartPreference;
  label: string;
  description: string;
}[] = [
  {
    value: "discovery",
    label: "Guided Discovery",
    description: "Answer practical questions to shape a complete project plan.",
  },
  {
    value: "capture",
    label: "Quick Idea Capture",
    description: "Start with a short brief and organize the idea later.",
  },
];

export function SettingsPanel() {
  const { preferences, error: preferencesError } = useAppPreferences();
  const [projectCount, setProjectCount] = useState<number | null>(null);
  const [dataError, setDataError] = useState("");
  const [dataNotice, setDataNotice] = useState("");
  const [preferenceNotice, setPreferenceNotice] = useState("");
  const [preferenceError, setPreferenceError] = useState("");

  useEffect(() => {
    function refreshProjectCount() {
      try {
        setProjectCount(getSavedProjects().length);
        setDataError("");
      } catch (error) {
        setProjectCount(null);
        setDataError(
          error instanceof Error
            ? error.message
            : "Saved projects could not be loaded.",
        );
      }
    }

    refreshProjectCount();
  }, []);

  function updateTheme(theme: ThemePreference) {
    try {
      saveAppPreferences({ ...preferences, theme });
      setPreferenceNotice("Appearance preference saved.");
      setPreferenceError("");
    } catch (error) {
      setPreferenceNotice("");
      setPreferenceError(
        error instanceof Error ? error.message : "Settings could not be saved.",
      );
    }
  }

  function updateProjectStart(projectStart: ProjectStartPreference) {
    try {
      saveAppPreferences({ ...preferences, projectStart });
      setPreferenceNotice("Workspace preference saved.");
      setPreferenceError("");
    } catch (error) {
      setPreferenceNotice("");
      setPreferenceError(
        error instanceof Error ? error.message : "Settings could not be saved.",
      );
    }
  }

  function exportProjects() {
    try {
      const projects = getSavedProjects();
      const file = new Blob(
        [
          JSON.stringify(
            { exportedAt: new Date().toISOString(), projects },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `projectplanner-projects-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setProjectCount(projects.length);
      setDataError("");
      setDataNotice(
        projects.length === 1
          ? "Your project export has been downloaded."
          : `Your ${projects.length} projects have been downloaded.`,
      );
    } catch (error) {
      setDataNotice("");
      setDataError(
        error instanceof Error
          ? error.message
          : "Projects could not be exported.",
      );
    }
  }

  function removeProjects() {
    if (projectCount === null || projectCount === 0) {
      return;
    }

    const confirmed = window.confirm(
      `Delete all ${projectCount} saved ${
        projectCount === 1 ? "guest project" : "guest projects"
      } from this browser? This cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }

    try {
      const removedCount = clearSavedProjects();
      setProjectCount(0);
      setDataError("");
      setDataNotice(
        removedCount === 1
          ? "1 saved project was removed."
          : `${removedCount} saved projects were removed.`,
      );
    } catch (error) {
      setDataNotice("");
      setDataError(
        error instanceof Error
          ? error.message
          : "Saved projects could not be removed.",
      );
    }
  }

  return (
    <div className={styles.content}>
      <header className={styles.pageHeader}>
        <p className={styles.eyebrow}>Make this workspace yours</p>
        <h1>Settings</h1>
        <p className={styles.pageDescription}>
          Adjust how ProjectPlanner looks and where a new project begins.
        </p>
      </header>

      <section className={styles.settingsSection} aria-labelledby="appearance">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionNumber}>01 / Appearance</p>
          <h2 id="appearance">Choose a theme</h2>
          <p>Use your device setting or choose a theme that suits you.</p>
        </div>
        <fieldset className={styles.optionList}>
          <legend className={styles.visuallyHidden}>Appearance theme</legend>
          {themeOptions.map((option) => (
            <label className={styles.radioOption} key={option.value}>
              <input
                type="radio"
                name="theme"
                value={option.value}
                checked={preferences.theme === option.value}
                onChange={() => updateTheme(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>
      </section>

      <section className={styles.settingsSection} aria-labelledby="local-data">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionNumber}>02 / Local data</p>
          <h2 id="local-data">Guest projects in this browser</h2>
          <p>
            These projects have not been synced to an account. Export a backup
            or remove the local copies; synced account projects are unaffected.
          </p>
        </div>
        <div className={styles.dataPanel}>
          <div className={styles.dataSummary}>
            <strong aria-live="polite">
              {projectCount === null
                ? dataError
                  ? "Project count unavailable"
                  : "Loading guest project count…"
                : `${projectCount} guest ${
                    projectCount === 1 ? "project" : "projects"
                  }`}
            </strong>
            <span>Stored only on this device until imported</span>
          </div>
          <div className={styles.dataActions}>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={exportProjects}
            >
              Export projects
            </button>
            <button
              className={styles.dangerButton}
              type="button"
              onClick={removeProjects}
              disabled={projectCount === null || projectCount === 0}
            >
              Clear saved projects
            </button>
          </div>
          {dataError ? (
            <p className={styles.errorMessage} role="alert">
              {dataError}
            </p>
          ) : dataNotice ? (
            <p className={styles.statusMessage} role="status">
              {dataNotice}
            </p>
          ) : null}
        </div>
      </section>

      <section className={styles.settingsSection} aria-labelledby="workspace">
        <div className={styles.sectionHeading}>
          <p className={styles.sectionNumber}>03 / Workspace</p>
          <h2 id="workspace">Starting a new project</h2>
          <p>
            Choose the first step when you create a project from your workspace.
          </p>
        </div>
        <fieldset className={styles.startOptions}>
          <legend className={styles.visuallyHidden}>
            New project starting point
          </legend>
          {projectStartOptions.map((option) => (
            <label className={styles.startOption} key={option.value}>
              <input
                type="radio"
                name="projectStart"
                value={option.value}
                checked={preferences.projectStart === option.value}
                onChange={() => updateProjectStart(option.value)}
              />
              <span className={styles.startOptionCopy}>
                <strong>{option.label}</strong>
                <span>{option.description}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {preferencesError || preferenceError ? (
          <p className={styles.errorMessage} role="alert">
            {preferenceError || preferencesError}
          </p>
        ) : preferenceNotice ? (
          <p className={styles.statusMessage} role="status">
            {preferenceNotice}
          </p>
        ) : null}
      </section>
    </div>
  );
}
