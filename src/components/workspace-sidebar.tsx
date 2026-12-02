"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useHasHydrated } from "@/lib/use-has-hydrated";
import { AccountActions } from "./account-actions";
import styles from "./workspace-shell.module.css";

type WorkspaceSidebarProps = {
  isAdmin: boolean;
  brandName: string;
  tagline: string;
  signupsEnabled: boolean;
  guidedDiscoveryEnabled: boolean;
};

export function WorkspaceSidebar({
  isAdmin,
  brandName,
  tagline,
  signupsEnabled,
  guidedDiscoveryEnabled,
}: WorkspaceSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname() ?? "/";
  const isHydrated = useHasHydrated();
  const activePathname = isHydrated ? pathname : "";
  const isDashboard = activePathname === "/";
  const isCapture = activePathname === "/projects/new";
  const isDiscovery = activePathname === "/projects/new/discovery";
  const isProjects =
    activePathname === "/projects" ||
    (activePathname.startsWith("/projects/") &&
      !activePathname.startsWith("/projects/new"));
  const isShowcase = activePathname === "/showcase";
  const isSettings = activePathname === "/settings";
  const closeNavigation = () => setIsOpen(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        menuToggleRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <div className={styles.sidebarInner}>
      <div className={styles.sidebarHeader}>
        <Link
          className={styles.brand}
          href="/"
          aria-label="ProjectPlanner home"
          onClick={closeNavigation}
        >
          <span className={styles.brandMark} aria-hidden="true">
            P
          </span>
          <span className={styles.brandName}>{brandName}</span>
        </Link>

        <button
          ref={menuToggleRef}
          className={styles.menuToggle}
          type="button"
          aria-label={isOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={isOpen}
          aria-controls="workspace-navigation"
          onClick={() => setIsOpen((open) => !open)}
        >
          <span
            className={`${styles.menuIcon} ${
              isOpen ? styles.menuIconOpen : ""
            }`}
            aria-hidden="true"
          >
            <span className={styles.menuLine} />
            <span className={styles.menuLine} />
            <span className={styles.menuLine} />
          </span>
          <span className={styles.menuToggleText}>
            {isOpen ? "Close" : "Menu"}
          </span>
        </button>
      </div>

      <div
        className={`${styles.sidebarContent} ${
          isOpen ? styles.sidebarContentOpen : ""
        }`}
      >
        <div className={styles.workspaceLabel}>Workspace</div>

        <nav
          className={styles.navigation}
          id="workspace-navigation"
          aria-label="Main navigation"
        >
          <ul className={`${styles.navigationList} ${styles.mobileMenuList}`}>
            <li>
              <Link
                className={`${styles.navigationItem} ${
                  isDashboard ? styles.activeNavigationItem : ""
                }`}
                href="/"
                aria-current={isDashboard ? "page" : undefined}
                onClick={closeNavigation}
              >
                Dashboard
              </Link>
            </li>
            {isCapture ? (
              <li>
                <span
                  className={`${styles.navigationItem} ${styles.activeNavigationItem}`}
                  aria-current="page"
                >
                  Capture
                </span>
              </li>
            ) : (
              <li>
                <Link
                  className={styles.navigationItem}
                  href="/projects/new"
                  onClick={closeNavigation}
                >
                  Capture
                </Link>
              </li>
            )}
            {guidedDiscoveryEnabled && isDiscovery ? (
              <li>
                <span
                  className={`${styles.navigationItem} ${styles.activeNavigationItem}`}
                  aria-current="page"
                >
                  Discovery
                </span>
              </li>
            ) : guidedDiscoveryEnabled ? (
              <li>
                <Link
                  className={styles.navigationItem}
                  href="/projects/new/discovery"
                  onClick={closeNavigation}
                >
                  Discovery
                </Link>
              </li>
            ) : null}
            {isAdmin ? (
              <li>
                <Link
                  className={styles.navigationItem}
                  href="/admin"
                  onClick={closeNavigation}
                >
                  Admin
                </Link>
              </li>
            ) : null}
            <li>
              <Link
                className={`${styles.navigationItem} ${
                  isProjects ? styles.activeNavigationItem : ""
                }`}
                href="/projects"
                aria-current={isProjects ? "page" : undefined}
                onClick={closeNavigation}
              >
                Projects
              </Link>
            </li>
            <li>
              {isShowcase ? (
                <span
                  className={`${styles.navigationItem} ${styles.activeNavigationItem}`}
                  aria-current="page"
                >
                  Showcase
                </span>
              ) : (
                <Link
                  className={styles.navigationItem}
                  href="/showcase"
                  onClick={closeNavigation}
                >
                  Showcase
                </Link>
              )}
            </li>
            <li>
              {isSettings ? (
                <span
                  className={`${styles.navigationItem} ${styles.activeNavigationItem}`}
                  aria-current="page"
                >
                  Settings
                </span>
              ) : (
                <Link
                  className={styles.navigationItem}
                  href="/settings"
                  onClick={closeNavigation}
                >
                  Settings
                </Link>
              )}
            </li>
          </ul>
        </nav>

        <AccountActions signupsEnabled={signupsEnabled} />

        <div className={styles.sidebarNote}>
          <span className={styles.sidebarNoteLabel}>A little more focus</span>
          <p>{tagline}</p>
        </div>
      </div>
    </div>
  );
}
