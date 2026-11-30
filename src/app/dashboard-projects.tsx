"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  getSavedProjects,
  PROJECTS_CHANGED_EVENT,
  type SavedProject,
} from "@/lib/project-storage";
import {
  getSyncedProjects,
  importGuestProjects,
} from "@/lib/project-sync";
import styles from "./page.module.css";

type DashboardProjectsProps = {
  heading?: string;
  eyebrow?: string;
};

export function DashboardProjects({
  heading = "Recent projects",
  eyebrow = "Keep your momentum",
}: DashboardProjectsProps) {
  const { isLoaded, isSignedIn } = useUser();
  const [projects, setProjects] = useState<SavedProject[] | null>(null);
  const [error, setError] = useState("");
  const [guestProjectCount, setGuestProjectCount] = useState<number | null>(
    null,
  );
  const [guestProjectError, setGuestProjectError] = useState("");
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  const [importError, setImportError] = useState("");

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    let active = true;

    async function refreshProjects() {
      let localProjects: SavedProject[] | null = null;
      let localProjectError = "";

      try {
        localProjects = getSavedProjects();
        if (active) {
          setGuestProjectCount(localProjects.length);
          setGuestProjectError("");
        }
      } catch (loadError) {
        localProjectError =
          loadError instanceof Error
            ? loadError.message
            : "Guest projects could not be loaded.";
        if (active) {
          setGuestProjectCount(null);
          setGuestProjectError(localProjectError);
        }
      }

      if (!isSignedIn) {
        if (active) {
          setProjects(localProjects);
          setError(localProjectError);
        }
        return;
      }

      try {
        const accountProjects = await getSyncedProjects();
        if (active) {
          setProjects(accountProjects);
          setError("");
        }
      } catch (loadError) {
        if (active) {
          setProjects(null);
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Your account projects could not be loaded.",
          );
        }
      }
    }

    function handleRefresh() {
      void refreshProjects();
    }

    void refreshProjects();
    window.addEventListener(PROJECTS_CHANGED_EVENT, handleRefresh);
    window.addEventListener("storage", handleRefresh);
    window.addEventListener("focus", handleRefresh);

    return () => {
      active = false;
      window.removeEventListener(PROJECTS_CHANGED_EVENT, handleRefresh);
      window.removeEventListener("storage", handleRefresh);
      window.removeEventListener("focus", handleRefresh);
    };
  }, [isLoaded, isSignedIn]);

  async function handleImportGuestProjects() {
    if (importing) {
      return;
    }

    setImporting(true);
    setImportStatus("");
    setImportError("");

    try {
      const result = await importGuestProjects();
      setImportStatus(
        result.importedCount > 0
          ? `Imported ${result.importedCount} ${
              result.importedCount === 1 ? "project" : "projects"
            } to your account${
              result.alreadyPresentCount > 0
                ? `; ${result.alreadyPresentCount} were already there`
                : ""
            }. Local copies remain on this device.`
          : "These guest projects are already in your account. Local copies remain on this device.",
      );
      try {
        setProjects(await getSyncedProjects());
        setError("");
      } catch (loadFailure) {
        setError(
          loadFailure instanceof Error
            ? loadFailure.message
            : "Your account projects could not be refreshed.",
        );
      }
    } catch (importFailure) {
      setImportError(
        importFailure instanceof Error
          ? importFailure.message
          : "Guest projects could not be imported.",
      );
    } finally {
      setImporting(false);
    }
  }

  const projectCount = projects?.length ?? 0;

  return (
    <section
      className={styles.projectsSection}
      aria-labelledby="saved-projects-title"
    >
      <div className={styles.sectionHeader}>
        <div>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h2 id="saved-projects-title">{heading}</h2>
        </div>
        <span className={styles.projectCount}>
          {projects === null
            ? "Loading"
            : `${projectCount} ${projectCount === 1 ? "project" : "projects"}`}
        </span>
      </div>

      {isLoaded && isSignedIn && guestProjectError && (
        <p className={styles.projectsError} role="alert">
          {guestProjectError}
        </p>
      )}
      {isLoaded &&
        isSignedIn &&
        guestProjectCount !== null &&
        guestProjectCount > 0 && (
          <div className={styles.guestImportPanel}>
            <div>
              <p className={styles.guestImportEyebrow}>Guest projects</p>
              <p>
                {guestProjectCount}{" "}
                {guestProjectCount === 1 ? "project is" : "projects are"} saved
                only in this browser. Import them to access them across your
                devices; local copies will remain here.
              </p>
            </div>
            <button
              className={styles.guestImportButton}
              type="button"
              onClick={handleImportGuestProjects}
              disabled={importing}
            >
              {importing ? "Importing..." : "Import guest projects"}
            </button>
          </div>
        )}
      {importStatus && (
        <p className={styles.projectsStatus} role="status">
          {importStatus}
        </p>
      )}
      {importError && (
        <p className={styles.projectsError} role="alert">
          {importError}
        </p>
      )}

      {error ? (
        <p className={styles.projectsError} role="alert">
          {error}
        </p>
      ) : projects === null ? (
        <p className={styles.projectsLoading} role="status">
          Loading your saved projects…
        </p>
      ) : projects.length > 0 ? (
        <ul className={styles.savedProjectsList}>
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                className={styles.savedProjectCard}
                href={`/projects/${project.id}`}
              >
                <span className={styles.savedProjectType}>
                  {project.mode === "client" ? "Client project" : "Personal idea"}
                </span>
                <h3>{project.title}</h3>
                <p className={styles.savedProjectBrief}>{project.brief}</p>
                <span className={styles.savedProjectFooter}>
                  Updated{" "}
                  {new Intl.DateTimeFormat(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).format(new Date(project.updatedAt))}
                  <span aria-hidden="true">Open project →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.emptyState}>
          <div className={styles.emptyCopy}>
            <p className={styles.emptyKicker}>The next chapter</p>
            <h3>Big ideas. Clear plans.</h3>
            <p>
              No saved projects yet. Create a plan and save it to see it here.
            </p>
          </div>
          <div className={styles.emptyVisual} aria-hidden="true">
            <span className={styles.visualLabel}>Projects</span>
            <span className={styles.visualNumber}>00</span>
            <span className={styles.visualFooter}>Start here</span>
          </div>
        </div>
      )}
    </section>
  );
}
