"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProjectCardsLoading } from "@/components/workspace-loading";
import {
  deleteSavedProject,
  getSavedProjects,
  PROJECTS_CHANGED_EVENT,
  saveProject,
  type SavedProject,
} from "@/lib/project-storage";
import {
  isProjectProgressStatus,
  normalizeProjectDraft,
  type ProjectProgressStatus,
} from "@/lib/project-schema";
import {
  deleteSyncedProject,
  getSyncedProjects,
  importGuestProjects,
  saveSyncedProject,
} from "@/lib/project-sync";
import styles from "./page.module.css";

type DashboardProjectsProps = {
  view?: "dashboard" | "library";
  heading?: string;
  eyebrow?: string;
};

export function DashboardProjects({
  view = "dashboard",
  heading = "Recent projects",
  eyebrow = "Keep your momentum",
}: DashboardProjectsProps) {
  const isDashboardView = view === "dashboard";
  const isLibraryView = view === "library";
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
  const [projectPendingDelete, setProjectPendingDelete] = useState<
    string | null
  >(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(
    null,
  );
  const [deleteStatus, setDeleteStatus] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [updatingProgressProjectId, setUpdatingProgressProjectId] = useState<
    string | null
  >(null);
  const [progressUpdateStatus, setProgressUpdateStatus] = useState("");
  const [progressUpdateError, setProgressUpdateError] = useState("");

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

  async function handleDeleteProject(projectId: string) {
    if (!isLoaded || deletingProjectId) {
      return;
    }

    setDeletingProjectId(projectId);
    setDeleteStatus("");
    setDeleteError("");

    try {
      if (isSignedIn) {
        await deleteSyncedProject(projectId);
      } else if (!deleteSavedProject(projectId)) {
        throw new Error("This project no longer exists.");
      }

      setProjects((current) =>
        current ? current.filter((project) => project.id !== projectId) : null,
      );
      setProjectPendingDelete(null);
      setDeleteStatus("Project deleted.");
    } catch (deleteFailure) {
      setDeleteError(
        deleteFailure instanceof Error
          ? deleteFailure.message
          : "The project could not be deleted.",
      );
    } finally {
      setDeletingProjectId(null);
    }
  }

  async function handleProgressStatusChange(
    project: SavedProject,
    progressStatus: ProjectProgressStatus,
  ) {
    if (!isLoaded || updatingProgressProjectId) {
      return;
    }

    if ((project.progressStatus ?? "pending") === progressStatus) {
      return;
    }

    setUpdatingProgressProjectId(project.id);
    setProgressUpdateStatus("");
    setProgressUpdateError("");

    try {
      const draft = normalizeProjectDraft({ ...project, progressStatus });
      const updatedProject = isSignedIn
        ? await saveSyncedProject(draft, project.id)
        : saveProject(draft, project.id);

      setProjects((current) =>
        current
          ? current
              .map((item) =>
                item.id === updatedProject.id ? updatedProject : item,
              )
              .sort(
                (first, second) =>
                  Date.parse(second.updatedAt) - Date.parse(first.updatedAt),
              )
          : null,
      );
      setProgressUpdateStatus(
        `${project.title} marked ${
          progressStatus === "completed" ? "completed" : "pending"
        }.`,
      );
    } catch (statusFailure) {
      setProgressUpdateError(
        statusFailure instanceof Error
          ? statusFailure.message
          : "The project status could not be updated.",
      );
    } finally {
      setUpdatingProgressProjectId(null);
    }
  }

  const projectCount = projects?.length ?? 0;
  const visibleProjects =
    projects === null
      ? []
      : isDashboardView
        ? projects.slice(0, 3)
        : projects;
  const pendingProjectCount =
    projects?.filter((project) => project.progressStatus !== "completed")
      .length ?? 0;
  const completedProjectCount =
    projects?.filter((project) => project.progressStatus === "completed")
      .length ?? 0;

  return (
    <section
      className={styles.projectsSection}
      aria-labelledby="saved-projects-title"
    >
      {isDashboardView && !error && (
        <section
          className={styles.dashboardSnapshot}
          aria-labelledby="workspace-snapshot-title"
          aria-busy={projects === null}
        >
          <div className={styles.snapshotHeader}>
            <div>
              <p className={styles.eyebrow}>Workspace overview</p>
              <h2 id="workspace-snapshot-title">Your project pulse</h2>
            </div>
            <p>See what you have planned and pick up where you left off.</p>
          </div>
          <dl className={styles.snapshotGrid}>
            <div className={styles.snapshotCard}>
              <dt>Total projects</dt>
              <dd>{projects === null ? "—" : projectCount}</dd>
              <p>Plans and quick ideas</p>
            </div>
            <div className={styles.snapshotCard}>
              <dt>Pending</dt>
              <dd>{projects === null ? "—" : pendingProjectCount}</dd>
              <p>Still in progress</p>
            </div>
            <div className={styles.snapshotCard}>
              <dt>Completed</dt>
              <dd>{projects === null ? "—" : completedProjectCount}</dd>
              <p>Marked finished</p>
            </div>
          </dl>
        </section>
      )}

      <div
        className={`${styles.sectionHeader} ${
          isDashboardView ? styles.dashboardSectionHeader : ""
        }`}
      >
        <div>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h2 id="saved-projects-title">{heading}</h2>
        </div>
        <div className={styles.sectionHeaderActions}>
          <span className={styles.projectCount}>
            {projects === null
              ? "Loading"
              : isDashboardView && visibleProjects.length < projectCount
                ? `Showing ${visibleProjects.length} of ${projectCount} projects`
                : `${projectCount} ${
                    projectCount === 1 ? "project" : "projects"
                  }`}
          </span>
          {isDashboardView && (
            <Link className={styles.viewAllLink} href="/projects">
              View all projects <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>

      {isLibraryView && isLoaded && isSignedIn && guestProjectError && (
        <p className={styles.projectsError} role="alert">
          {guestProjectError}
        </p>
      )}
      {isLibraryView &&
        isLoaded &&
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
      {isLibraryView && importStatus && (
        <p className={styles.projectsStatus} role="status">
          {importStatus}
        </p>
      )}
      {isLibraryView && importError && (
        <p className={styles.projectsError} role="alert">
          {importError}
        </p>
      )}
      {isLibraryView && deleteStatus && (
        <p className={styles.projectsStatus} role="status">
          {deleteStatus}
        </p>
      )}
      {isLibraryView && deleteError && (
        <p className={styles.projectsError} role="alert">
          {deleteError}
        </p>
      )}
      {isLibraryView && progressUpdateStatus && (
        <p className={styles.projectsStatus} role="status">
          {progressUpdateStatus}
        </p>
      )}
      {isLibraryView && progressUpdateError && (
        <p className={styles.projectsError} role="alert">
          {progressUpdateError}
        </p>
      )}

      {error ? (
        <p className={styles.projectsError} role="alert">
          {error}
        </p>
      ) : projects === null ? (
        <ProjectCardsLoading />
      ) : visibleProjects.length > 0 ? (
        <ul className={styles.savedProjectsList}>
          {visibleProjects.map((project) => {
            const isDraft = project.status === "draft";
            const projectHref = isDraft
              ? `/projects/new/discovery?draftId=${encodeURIComponent(project.id)}`
              : `/projects/${project.id}`;

            return (
              <li className={styles.savedProjectItem} key={project.id}>
                <Link className={styles.savedProjectCard} href={projectHref}>
                  <div className={styles.projectBadgeRow}>
                    <span className={styles.savedProjectType}>
                      {isDraft
                        ? "Quick draft"
                        : project.mode === "client"
                          ? "Client project"
                          : "Personal idea"}
                    </span>
                    <span
                      className={`${styles.progressBadge} ${
                        project.progressStatus === "completed"
                          ? styles.progressBadgeCompleted
                          : ""
                      }`}
                    >
                      {project.progressStatus === "completed"
                        ? "Completed"
                        : "Pending"}
                    </span>
                  </div>
                  <h3>{project.title}</h3>
                  <p className={styles.savedProjectBrief}>
                    {project.brief ||
                      (isDraft
                        ? "Quick idea saved. Continue planning when you’re ready."
                        : "")}
                  </p>
                  <span className={styles.savedProjectFooter}>
                    {isDraft
                      ? "Draft saved"
                      : `Updated ${new Intl.DateTimeFormat(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        }).format(new Date(project.updatedAt))}`}
                    <span aria-hidden="true">
                      {isDraft ? "Continue planning →" : "Open project →"}
                    </span>
                  </span>
                </Link>
                {isLibraryView && (
                  <label className={styles.progressControl}>
                    <span>Progress status</span>
                    <select
                      aria-label={`Progress status for ${project.title}`}
                      value={project.progressStatus ?? "pending"}
                      disabled={
                        !isLoaded || updatingProgressProjectId !== null
                      }
                      onChange={(event) => {
                        const nextStatus = event.currentTarget.value;
                        if (isProjectProgressStatus(nextStatus)) {
                          void handleProgressStatusChange(
                            project,
                            nextStatus,
                          );
                        }
                      }}
                    >
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                    </select>
                    {updatingProgressProjectId === project.id && (
                      <span className={styles.progressSaving}>Saving...</span>
                    )}
                  </label>
                )}
                {isLibraryView ? (
                  projectPendingDelete === project.id ? (
                    <div
                      className={styles.deleteProjectConfirmation}
                      role="group"
                      aria-label={`Confirm deleting ${project.title}`}
                    >
                      <p>This cannot be undone.</p>
                      <button
                        className={styles.confirmDeleteButton}
                        type="button"
                        onClick={() => void handleDeleteProject(project.id)}
                        disabled={deletingProjectId !== null}
                      >
                        {deletingProjectId === project.id
                          ? "Deleting..."
                          : "Delete project"}
                      </button>
                      <button
                        className={styles.cancelDeleteButton}
                        type="button"
                        onClick={() => {
                          setProjectPendingDelete(null);
                          setDeleteError("");
                        }}
                        disabled={deletingProjectId !== null}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className={styles.deleteProjectButton}
                      type="button"
                      onClick={() => {
                        setProjectPendingDelete(project.id);
                        setDeleteStatus("");
                        setDeleteError("");
                      }}
                      disabled={deletingProjectId !== null}
                      aria-label={`Delete ${project.title}`}
                      title="Delete project"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.7"
                      >
                        <path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3" />
                      </svg>
                    </button>
                  )
                ) : null}
              </li>
            );
          })}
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
