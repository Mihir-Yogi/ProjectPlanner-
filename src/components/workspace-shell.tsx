import type { ReactNode } from "react";
import { Suspense, ViewTransition } from "react";
import { auth } from "@clerk/nextjs/server";
import {
  isAdminUserId,
  isRootAdminUserId,
} from "@/lib/admin-access";
import { getSiteSettingsOrDefault } from "@/lib/site-settings";
import { WorkspaceSidebar, type WorkspacePage } from "./workspace-sidebar";
import styles from "./workspace-shell.module.css";

type WorkspaceShellProps = {
  activePage: WorkspacePage;
  children: ReactNode;
};

export function WorkspaceShell(props: WorkspaceShellProps) {
  return (
    <Suspense
      fallback={
        <div className={styles.shellLoading} role="status">
          Loading workspace…
        </div>
      }
    >
      <WorkspaceShellContent {...props} />
    </Suspense>
  );
}

async function WorkspaceShellContent({
  activePage,
  children,
}: WorkspaceShellProps) {
  const [{ userId }, siteSettings] = await Promise.all([
    auth(),
    getSiteSettingsOrDefault(),
  ]);
  let isAdmin = userId !== null && isRootAdminUserId(userId);
  if (userId && !isAdmin) {
    try {
      isAdmin = await isAdminUserId(userId);
    } catch (error) {
      console.error("Could not resolve admin navigation access.", error);
    }
  }

  return (
    <div className={styles.appFrame}>
      <aside className={styles.sidebar}>
        <WorkspaceSidebar
          activePage={activePage}
          isAdmin={isAdmin}
          brandName={siteSettings.settings.brandName}
          tagline={siteSettings.settings.tagline}
          signupsEnabled={siteSettings.settings.signupsEnabled}
          guidedDiscoveryEnabled={
            siteSettings.settings.guidedDiscoveryEnabled
          }
        />
      </aside>
      <main className={styles.main}>
        {siteSettings.unavailable ? (
          <p className={styles.settingsUnavailable} role="status">
            Live site settings are unavailable. The default workspace settings
            are being used.
          </p>
        ) : null}
        <ViewTransition
          enter="workspace-page-enter"
          exit="workspace-page-exit"
          update="workspace-page-update"
          share="none"
          default="none"
        >
          {children}
        </ViewTransition>
      </main>
    </div>
  );
}
