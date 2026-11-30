import Link from "next/link";
import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { getSiteSettingsOrDefault } from "@/lib/site-settings";
import { GuidedDiscoveryExperience } from "./guided-discovery-experience";
import styles from "./page.module.css";

export default function GuidedDiscoveryPage() {
  return (
    <Suspense fallback={<p role="status">Loading Guided Discovery…</p>}>
      <GuidedDiscoveryContent />
    </Suspense>
  );
}

async function GuidedDiscoveryContent() {
  const { settings } = await getSiteSettingsOrDefault();
  return (
    <WorkspaceShell activePage="discovery">
      <div className={styles.content}>
        <Link className={styles.backLink} href="/projects/new">
          Back to Quick Idea Capture
        </Link>
        {settings.guidedDiscoveryEnabled ? (
          <GuidedDiscoveryExperience />
        ) : (
          <section className={styles.disabledState} role="status">
            <h1>Guided Discovery is temporarily unavailable</h1>
            <p>
              You can still start a project with Quick Idea Capture.
            </p>
            <Link href="/projects/new">Open Quick Idea Capture</Link>
          </section>
        )}
      </div>
    </WorkspaceShell>
  );
}
