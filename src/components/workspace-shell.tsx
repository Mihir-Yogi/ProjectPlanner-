import type { ReactNode } from "react";
import { Suspense, ViewTransition } from "react";
import { auth } from "@clerk/nextjs/server";
import {
  isAdminUserId,
  isRootAdminUserId,
} from "@/lib/admin-access";
import { getSiteSettingsOrDefault } from "@/lib/site-settings";
import { WorkspaceSettingsProvider } from "./workspace-settings-context";
import {
  WorkspaceRouteLoading,
  WorkspaceSidebarLoading,
} from "./workspace-loading";
import { WorkspaceSidebar } from "./workspace-sidebar";
import styles from "./workspace-shell.module.css";

type WorkspaceShellProps = {
  children: ReactNode;
};

export function WorkspaceShell({ children }: WorkspaceShellProps) {
  return (
    <Suspense
      fallback={<WorkspaceRouteLoading />}
    >
      <WorkspaceShellContent>{children}</WorkspaceShellContent>
    </Suspense>
  );
}

async function WorkspaceShellContent({ children }: WorkspaceShellProps) {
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
    <WorkspaceSettingsProvider
      guidedDiscoveryEnabled={siteSettings.settings.guidedDiscoveryEnabled}
    >
      <div className={styles.appFrame}>
        <aside className={styles.sidebar}>
          <Suspense fallback={<WorkspaceSidebarLoading embedded />}>
            <WorkspaceSidebar
              isAdmin={isAdmin}
              brandName={siteSettings.settings.brandName}
              tagline={siteSettings.settings.tagline}
              signupsEnabled={siteSettings.settings.signupsEnabled}
              guidedDiscoveryEnabled={
                siteSettings.settings.guidedDiscoveryEnabled
              }
            />
          </Suspense>
        </aside>
        <main className={styles.main}>
          {siteSettings.unavailable ? (
            <p className={styles.settingsUnavailable} role="status">
              Live site settings are unavailable. The default workspace
              settings are being used.
            </p>
          ) : null}
          <ViewTransition
            update="workspace-page-update"
            share="none"
            default="none"
          >
            {children}
          </ViewTransition>
        </main>
      </div>
    </WorkspaceSettingsProvider>
  );
}
