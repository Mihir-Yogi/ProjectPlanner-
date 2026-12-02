"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { useHasHydrated } from "@/lib/use-has-hydrated";
import styles from "./workspace-loading.module.css";

type WorkspaceLoadingProps = {
  variant?:
    | "dashboard"
    | "discovery"
    | "settings"
    | "projects"
    | "capture"
    | "project"
    | "showcase";
  includeShell?: boolean;
  showBackLink?: boolean;
};

function SkeletonBar({ className }: { className: string }) {
  return <span className={`${styles.shimmer} ${className}`} />;
}

function ProjectCardSkeletons() {
  return (
    <div className={styles.projectCards}>
      {["first", "second"].map((card) => (
        <div className={styles.projectCard} key={card}>
          <SkeletonBar className={styles.projectType} />
          <SkeletonBar className={styles.projectTitle} />
          <div className={styles.projectBrief}>
            <SkeletonBar className={styles.projectBriefLine} />
            <SkeletonBar className={styles.projectBriefLine} />
            <SkeletonBar className={styles.projectBriefLineShort} />
          </div>
          <div className={styles.projectFooter}>
            <SkeletonBar className={styles.projectDate} />
            <SkeletonBar className={styles.projectAction} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function WorkspaceSidebarLoading({
  variant,
  embedded = false,
}: Pick<WorkspaceLoadingProps, "variant"> & { embedded?: boolean } = {}) {
  const Wrapper = embedded ? "div" : "aside";
  return (
    <Wrapper
      className={embedded ? undefined : styles.sidebar}
      aria-hidden="true"
    >
      <div className={styles.sidebarInner}>
        <div className={styles.sidebarHeader}>
          <div className={styles.brand}>
            <SkeletonBar className={styles.brandMark} />
            <SkeletonBar className={styles.brandName} />
          </div>
          <SkeletonBar className={styles.menuButton} />
        </div>

        <div className={styles.sidebarContent}>
          <SkeletonBar className={styles.sectionLabel} />
          <nav className={styles.navigation}>
            <div
              className={`${styles.navigationItem} ${
                variant === "dashboard" ? styles.activeNavigationItem : ""
              }`}
            >
              <SkeletonBar className={styles.navigationTextDashboard} />
            </div>
            <div
              className={`${styles.navigationItem} ${
                variant === "capture" ? styles.activeNavigationItem : ""
              }`}
            >
              <SkeletonBar className={styles.navigationTextCapture} />
            </div>
            <div
              className={`${styles.navigationItem} ${
                variant === "discovery" ? styles.activeNavigationItem : ""
              }`}
            >
              <SkeletonBar className={styles.navigationTextDiscovery} />
            </div>
            <div
              className={`${styles.navigationItem} ${
                variant === "projects" || variant === "project"
                  ? styles.activeNavigationItem
                  : ""
              }`}
            >
              <SkeletonBar className={styles.navigationTextProjects} />
            </div>
            <div
              className={`${styles.navigationItem} ${
                variant === "showcase" ? styles.activeNavigationItem : ""
              }`}
            >
              <SkeletonBar className={styles.navigationTextShowcase} />
            </div>
            <div
              className={`${styles.navigationItem} ${
                variant === "settings" ? styles.activeNavigationItem : ""
              }`}
            >
              <SkeletonBar className={styles.navigationTextSettings} />
            </div>
          </nav>
          <div className={styles.accountActions}>
            <SkeletonBar className={styles.accountButton} />
            <SkeletonBar className={styles.accountButton} />
          </div>
          <div className={styles.sidebarNote}>
            <SkeletonBar className={styles.sidebarNoteLabel} />
            <SkeletonBar className={styles.sidebarNoteLine} />
            <SkeletonBar className={styles.sidebarNoteLineShort} />
          </div>
        </div>
      </div>
    </Wrapper>
  );
}

function DashboardSkeleton() {
  return (
    <div className={styles.dashboardContent}>
      <header className={styles.dashboardHeader}>
        <div className={styles.dashboardHeading}>
          <SkeletonBar className={styles.dashboardEyebrow} />
          <SkeletonBar className={styles.dashboardTitle} />
          <SkeletonBar className={styles.dashboardDescription} />
        </div>
        <div className={styles.createAction}>
          <SkeletonBar className={styles.createButton} />
          <SkeletonBar className={styles.createNote} />
        </div>
      </header>

      <section
        className={styles.dashboardSnapshotSkeleton}
        aria-label="Loading workspace overview"
      >
        <div className={styles.snapshotSkeletonHeading}>
          <SkeletonBar className={styles.sectionEyebrow} />
          <SkeletonBar className={styles.snapshotSkeletonTitle} />
        </div>
        <div className={styles.snapshotSkeletonGrid}>
          {["first", "second", "third"].map((card) => (
            <div className={styles.snapshotSkeletonCard} key={card}>
              <SkeletonBar className={styles.snapshotSkeletonLabel} />
              <SkeletonBar className={styles.snapshotSkeletonMetric} />
              <SkeletonBar className={styles.snapshotSkeletonDescription} />
            </div>
          ))}
        </div>
      </section>

      <section className={styles.projectsSection}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeading}>
            <SkeletonBar className={styles.sectionEyebrow} />
            <SkeletonBar className={styles.sectionTitle} />
          </div>
          <SkeletonBar className={styles.projectCount} />
        </div>
        <ProjectCardSkeletons />
      </section>
    </div>
  );
}

function ProjectsSkeleton() {
  return (
    <div className={styles.projectsPageContent}>
      <header className={styles.projectsPageHeader}>
        <div className={styles.projectsPageHeading}>
          <SkeletonBar className={styles.projectsPageEyebrow} />
          <SkeletonBar className={styles.projectsPageTitle} />
          <SkeletonBar className={styles.projectsPageDescription} />
        </div>
        <SkeletonBar className={styles.projectsPageAction} />
      </header>

      <section className={styles.projectsSection}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionHeading}>
            <SkeletonBar className={styles.sectionEyebrow} />
            <SkeletonBar className={styles.sectionTitle} />
          </div>
          <SkeletonBar className={styles.projectCount} />
        </div>
        <ProjectCardSkeletons />
      </section>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className={styles.settingsContent}>
      <header className={styles.settingsPageHeader}>
        <SkeletonBar className={styles.settingsEyebrow} />
        <SkeletonBar className={styles.settingsTitle} />
        <SkeletonBar className={styles.settingsDescription} />
      </header>

      <section className={styles.settingsSection}>
        <div className={styles.settingsCopy}>
          <SkeletonBar className={styles.settingsSectionNumber} />
          <SkeletonBar className={styles.settingsSectionTitle} />
          <div className={styles.settingsSectionDescription}>
            <SkeletonBar className={styles.settingsDescriptionLine} />
            <SkeletonBar className={styles.settingsDescriptionShort} />
          </div>
        </div>
        <div className={styles.settingsOptionList}>
          <SkeletonBar className={styles.settingsOptionShort} />
          <SkeletonBar className={styles.settingsOptionMedium} />
          <SkeletonBar className={styles.settingsOptionShort} />
        </div>
      </section>

      <section className={styles.settingsSection}>
        <div className={styles.settingsCopy}>
          <SkeletonBar className={styles.settingsSectionNumber} />
          <SkeletonBar className={styles.settingsSectionTitle} />
          <div className={styles.settingsSectionDescription}>
            <SkeletonBar className={styles.settingsDescriptionLine} />
            <SkeletonBar className={styles.settingsDescriptionLine} />
            <SkeletonBar className={styles.settingsDescriptionShort} />
          </div>
        </div>
        <div className={styles.settingsDataPanel}>
          <div className={styles.settingsDataSummary}>
            <SkeletonBar className={styles.settingsDataCount} />
            <SkeletonBar className={styles.settingsDataNote} />
          </div>
          <div className={styles.settingsDataActions}>
            <SkeletonBar className={styles.settingsDataButton} />
            <SkeletonBar className={styles.settingsDataButton} />
          </div>
        </div>
      </section>

      <section className={styles.settingsSection}>
        <div className={styles.settingsCopy}>
          <SkeletonBar className={styles.settingsSectionNumber} />
          <SkeletonBar className={styles.settingsSectionTitle} />
          <div className={styles.settingsSectionDescription}>
            <SkeletonBar className={styles.settingsDescriptionLine} />
            <SkeletonBar className={styles.settingsDescriptionShort} />
          </div>
        </div>
        <div className={styles.settingsStartOptions}>
          <div className={styles.settingsStartOption}>
            <SkeletonBar className={styles.settingsRadio} />
            <div className={styles.settingsStartCopy}>
              <SkeletonBar className={styles.settingsStartTitle} />
              <SkeletonBar className={styles.settingsStartDescription} />
            </div>
          </div>
          <div className={styles.settingsStartOption}>
            <SkeletonBar className={styles.settingsRadio} />
            <div className={styles.settingsStartCopy}>
              <SkeletonBar className={styles.settingsStartTitle} />
              <SkeletonBar className={styles.settingsStartDescription} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function CaptureSkeleton() {
  return (
    <div className={styles.captureContent}>
      <SkeletonBar className={styles.captureBackLink} />
      <div className={styles.captureLayout}>
        <div className={styles.captureIntroPanel}>
          <div className={styles.captureIntroCopy}>
            <SkeletonBar className={`${styles.captureShimmer} ${styles.captureEyebrow}`} />
            <div className={styles.captureTitle}>
              <SkeletonBar className={`${styles.captureShimmer} ${styles.captureTitleLine}`} />
              <SkeletonBar className={`${styles.captureShimmer} ${styles.captureTitleShort}`} />
            </div>
            <div className={styles.captureDescription}>
              <SkeletonBar className={`${styles.captureShimmer} ${styles.captureDescriptionLine}`} />
              <SkeletonBar className={`${styles.captureShimmer} ${styles.captureDescriptionShort}`} />
            </div>
          </div>
          <div className={styles.captureStepNote}>
            <SkeletonBar className={`${styles.captureShimmer} ${styles.captureStepNumber}`} />
            <div className={styles.captureStepCopy}>
              <SkeletonBar className={`${styles.captureShimmer} ${styles.captureStepLabel}`} />
              <SkeletonBar className={`${styles.captureShimmer} ${styles.captureStepDescription}`} />
            </div>
          </div>
        </div>

        <div className={styles.captureForm}>
          <div className={styles.captureFormHeading}>
            <SkeletonBar className={styles.captureFormEyebrow} />
            <SkeletonBar className={styles.captureFormTitle} />
            <SkeletonBar className={styles.captureFormDescription} />
          </div>
          <div className={styles.captureFieldGroup}>
            <SkeletonBar className={styles.captureFieldLabel} />
            <SkeletonBar className={styles.captureInput} />
            <SkeletonBar className={styles.captureFieldHint} />
          </div>
          <div className={styles.captureFieldGroup}>
            <SkeletonBar className={styles.captureFieldLabelShort} />
            <SkeletonBar className={styles.captureTextarea} />
            <SkeletonBar className={styles.captureFieldHint} />
          </div>
          <div className={styles.captureSaveArea}>
            <SkeletonBar className={styles.captureSaveButton} />
            <SkeletonBar className={styles.captureSaveNote} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ProjectDetailsSkeleton() {
  return (
    <div className={styles.projectDetailsContent}>
      <SkeletonBar className={styles.projectBackLink} />
      <header className={styles.projectDetailsHeader}>
        <div className={styles.projectDetailsIntro}>
          <SkeletonBar className={styles.projectDetailsEyebrow} />
          <SkeletonBar className={styles.projectDetailsTitle} />
          <div className={styles.projectDetailsDescription}>
            <SkeletonBar className={styles.projectDetailsDescriptionLine} />
            <SkeletonBar className={styles.projectDetailsDescriptionShort} />
          </div>
        </div>
        <SkeletonBar className={styles.projectSavedLabel} />
      </header>
      <SkeletonBar className={styles.projectUpdatedDate} />

      <section className={styles.projectDetailSection}>
        <div className={styles.projectSectionHeading}>
          <SkeletonBar className={styles.projectSectionEyebrow} />
          <SkeletonBar className={styles.projectSectionTitle} />
        </div>
        <div className={styles.projectFeatureList}>
          <SkeletonBar className={styles.projectFeatureLine} />
          <SkeletonBar className={styles.projectFeatureLineShort} />
        </div>
      </section>

      <section className={styles.projectDetailSection}>
        <div className={styles.projectSectionHeading}>
          <SkeletonBar className={styles.projectSectionEyebrow} />
          <SkeletonBar className={styles.projectSectionTitle} />
        </div>
        <div className={styles.projectStackList}>
          <SkeletonBar className={styles.projectStackRow} />
          <SkeletonBar className={styles.projectStackRow} />
          <SkeletonBar className={styles.projectStackRow} />
          <SkeletonBar className={styles.projectStackRow} />
        </div>
      </section>

      <section className={styles.projectDetailSection}>
        <div className={styles.projectSectionHeading}>
          <SkeletonBar className={styles.projectSectionEyebrow} />
          <SkeletonBar className={styles.projectSectionTitle} />
        </div>
        <div className={styles.projectFeatureList}>
          <SkeletonBar className={styles.projectFeatureLine} />
          <SkeletonBar className={styles.projectFeatureLineShort} />
        </div>
      </section>

      <SkeletonBar className={styles.projectActionButton} />
    </div>
  );
}

function DiscoverySkeleton({ showBackLink }: { showBackLink: boolean }) {
  const experience = (
    <div className={styles.discoveryExperience}>
      <header className={styles.discoveryHeader}>
        <div className={styles.discoveryIntro}>
          <SkeletonBar className={styles.discoveryEyebrow} />
          <SkeletonBar className={styles.discoveryTitle} />
          <div className={styles.discoveryDescription}>
            <SkeletonBar className={styles.discoveryDescriptionLine} />
            <SkeletonBar className={styles.discoveryDescriptionLine} />
            <SkeletonBar className={styles.discoveryDescriptionShort} />
          </div>
        </div>

        <div className={styles.aiShowcase}>
          <div className={styles.aiShowcaseTop}>
            <SkeletonBar className={styles.aiOrb} />
            <div className={styles.aiEngineCopy}>
              <SkeletonBar className={styles.aiShowcaseLabel} />
              <SkeletonBar className={styles.aiShowcaseStatus} />
            </div>
          </div>
          <div className={styles.aiStageButtons}>
            <SkeletonBar className={styles.aiStageButton} />
            <SkeletonBar className={styles.aiStageButton} />
            <SkeletonBar className={styles.aiStageButton} />
          </div>
          <div className={styles.aiStageDescription}>
            <SkeletonBar className={styles.aiStageTitle} />
            <SkeletonBar className={styles.aiStageText} />
          </div>
        </div>

        <SkeletonBar className={styles.memoryNote} />
      </header>

      <section className={styles.wizard}>
        <div className={styles.question}>
          <SkeletonBar className={styles.questionEyebrow} />
          <SkeletonBar className={styles.questionTitle} />
          <div className={styles.questionDescription}>
            <SkeletonBar className={styles.questionDescriptionLine} />
            <SkeletonBar className={styles.questionDescriptionShort} />
          </div>
          <div className={styles.formField}>
            <SkeletonBar className={styles.fieldLabel} />
            <SkeletonBar className={styles.textInput} />
          </div>
          <div className={styles.formField}>
            <SkeletonBar className={styles.fieldLabel} />
            <SkeletonBar className={styles.textarea} />
          </div>
          <div className={styles.formField}>
            <SkeletonBar className={styles.fieldLabel} />
            <SkeletonBar className={styles.textInput} />
            <SkeletonBar className={styles.fieldLabel} />
          </div>
          <div className={styles.formField}>
            <SkeletonBar className={styles.fieldLabel} />
            <SkeletonBar className={styles.textInput} />
            <SkeletonBar className={styles.fieldLabel} />
          </div>
          <SkeletonBar className={styles.privacyNote} />
          <SkeletonBar className={styles.generateButton} />
        </div>
      </section>
    </div>
  );

  if (!showBackLink) {
    return experience;
  }

  return (
    <div className={styles.discoveryContent}>
      <SkeletonBar className={styles.backLink} />
      {experience}
    </div>
  );
}

type WorkspaceLoadingVariant = NonNullable<WorkspaceLoadingProps["variant"]>;

function getLoadingVariant(pathname: string | null): WorkspaceLoadingVariant {
  if (pathname === "/showcase") {
    return "showcase";
  }
  if (pathname === "/settings") {
    return "settings";
  }
  if (pathname === "/projects") {
    return "projects";
  }
  if (pathname === "/projects/new") {
    return "capture";
  }
  if (pathname === "/projects/new/discovery") {
    return "discovery";
  }
  if (pathname?.startsWith("/projects/")) {
    return "project";
  }
  return "dashboard";
}

function RouteAwareLoading({ includeShell }: { includeShell: boolean }) {
  const pathname = usePathname();
  const isHydrated = useHasHydrated();

  return (
    <WorkspaceLoading
      variant={isHydrated ? getLoadingVariant(pathname) : "project"}
      includeShell={includeShell}
    />
  );
}

export function WorkspaceRouteLoading({
  includeShell = true,
}: Pick<WorkspaceLoadingProps, "includeShell"> = {}) {
  return (
    <Suspense
      fallback={
        <WorkspaceLoading variant="project" includeShell={includeShell} />
      }
    >
      <RouteAwareLoading includeShell={includeShell} />
    </Suspense>
  );
}

export function ProjectCardsLoading() {
  return (
    <div
      className={styles.contentLoading}
      role="status"
      aria-label="Loading saved projects"
      aria-busy="true"
    >
      <div aria-hidden="true">
        <ProjectCardSkeletons />
      </div>
      <span className={styles.srOnly}>Loading saved projects…</span>
    </div>
  );
}

export function WorkspaceLoading({
  variant,
  includeShell = true,
  showBackLink = true,
}: WorkspaceLoadingProps) {
  const activeVariant = variant ?? "dashboard";
  const pageSkeleton =
    activeVariant === "discovery" ? (
      <DiscoverySkeleton showBackLink={showBackLink} />
    ) : activeVariant === "settings" ? (
      <SettingsSkeleton />
    ) : activeVariant === "projects" ? (
      <ProjectsSkeleton />
    ) : activeVariant === "showcase" ? (
      <ProjectsSkeleton />
    ) : activeVariant === "capture" ? (
      <CaptureSkeleton />
    ) : activeVariant === "project" ? (
      <ProjectDetailsSkeleton />
    ) : (
      <DashboardSkeleton />
    );

  if (!includeShell) {
    return (
      <div
        className={styles.contentLoading}
        role="status"
        aria-label="Loading page"
        aria-live="polite"
        aria-busy="true"
      >
        <div aria-hidden="true">{pageSkeleton}</div>
        <span className={styles.srOnly}>Getting your page ready…</span>
      </div>
    );
  }

  return (
    <div
      className={styles.frame}
      role="status"
      aria-label="Loading workspace"
      aria-live="polite"
      aria-busy="true"
    >
      <WorkspaceSidebarLoading variant={activeVariant} />
      <main className={styles.main} aria-hidden="true">
        {pageSkeleton}
      </main>
      <span className={styles.srOnly}>Getting your workspace ready…</span>
    </div>
  );
}
