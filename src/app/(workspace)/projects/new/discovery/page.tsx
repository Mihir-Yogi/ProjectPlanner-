"use client";

import Link from "next/link";
import { Suspense } from "react";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { useGuidedDiscoveryEnabled } from "@/components/workspace-settings-context";
import { GuidedDiscoveryExperience } from "@/app/projects/new/discovery/guided-discovery-experience";
import styles from "@/app/projects/new/discovery/page.module.css";

export default function GuidedDiscoveryPage() {
  const guidedDiscoveryEnabled = useGuidedDiscoveryEnabled();
  return (
    <div className={styles.content}>
      <Link className={styles.backLink} href="/projects/new">
        Back to Quick Idea Capture
      </Link>
      {guidedDiscoveryEnabled ? (
        <Suspense
          fallback={
            <WorkspaceLoading
              variant="discovery"
              includeShell={false}
              showBackLink={false}
            />
          }
        >
          <GuidedDiscoveryExperience />
        </Suspense>
      ) : (
        <section className={styles.disabledState} role="status">
          <h1>Guided Discovery is temporarily unavailable</h1>
          <p>You can still start a project with Quick Idea Capture.</p>
          <Link href="/projects/new">Open Quick Idea Capture</Link>
        </section>
      )}
    </div>
  );
}
