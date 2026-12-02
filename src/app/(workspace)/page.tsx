import { NewProjectLink } from "@/components/new-project-link";
import { DashboardProjects } from "@/app/dashboard-projects";
import styles from "@/app/page.module.css";

export default function DashboardPage() {
  return (
    <div className={styles.content}>
      <header className={styles.pageHeader}>
        <div className={styles.pageHeading}>
          <p className={styles.eyebrow}>Project pulse</p>
          <h1>Dashboard</h1>
          <p className={styles.pageDescription}>
            See what you are building and quickly return to your latest work.
          </p>
        </div>

        <div className={styles.createAction}>
          <NewProjectLink
            className={styles.createButton}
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

      <DashboardProjects
        view="dashboard"
        heading="Continue where you left off"
        eyebrow="Recent activity"
      />
    </div>
  );
}
