import { NewProjectLink } from "@/components/new-project-link";
import { WorkspaceShell } from "@/components/workspace-shell";
import { DashboardProjects } from "./dashboard-projects";
import { getSiteSettingsOrDefault } from "@/lib/site-settings";
import { Suspense } from "react";
import styles from "./page.module.css";

export default function DashboardPage() {
  return (
    <Suspense fallback={<p role="status">Loading your workspace…</p>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const { settings } = await getSiteSettingsOrDefault();
  return (
    <WorkspaceShell activePage="dashboard">
      <div className={styles.content}>
        <header className={styles.pageHeader}>
          <div className={styles.pageHeading}>
            <p className={styles.eyebrow}>Your workspace</p>
            <h1>Dashboard</h1>
            <p className={styles.pageDescription}>
              A clear place for ideas to become well-planned projects.
            </p>
          </div>

          <div className={styles.createAction}>
            <NewProjectLink
              className={styles.createButton}
              guidedDiscoveryEnabled={settings.guidedDiscoveryEnabled}
              aria-describedby="create-project-note"
            >
              <span aria-hidden="true">+</span>
              New project
            </NewProjectLink>
            <span className={styles.createNote} id="create-project-note">
              Start with a clear project plan
            </span>
          </div>
        </header>

        <DashboardProjects />
      </div>
    </WorkspaceShell>
  );
}
