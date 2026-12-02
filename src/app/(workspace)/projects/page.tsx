import { NewProjectLink } from "@/components/new-project-link";
import { DashboardProjects } from "@/app/dashboard-projects";
import styles from "@/app/projects/page.module.css";

export default function ProjectsPage() {
  return (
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

      <DashboardProjects
        view="library"
        heading="All projects"
        eyebrow="Project library"
      />
    </div>
  );
}
