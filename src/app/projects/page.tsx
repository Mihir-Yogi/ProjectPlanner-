import { NewProjectLink } from "@/components/new-project-link";
import { WorkspaceShell } from "@/components/workspace-shell";
import { DashboardProjects } from "../dashboard-projects";
import styles from "./page.module.css";

export default function ProjectsPage() {
  return (
    <WorkspaceShell activePage="projects">
      <div className={styles.content}>
        <header className={styles.pageHeader}>
          <div>
            <p className={styles.eyebrow}>Your workspace</p>
            <h1>Projects</h1>
            <p className={styles.pageDescription}>
              Find and reopen your saved project plans.
            </p>
          </div>
          <NewProjectLink className={styles.createButton}>
            <span aria-hidden="true">+</span>
            New project
          </NewProjectLink>
        </header>

        <DashboardProjects heading="All projects" eyebrow="Project library" />
      </div>
    </WorkspaceShell>
  );
}
