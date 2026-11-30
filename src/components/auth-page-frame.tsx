import type { ReactNode } from "react";
import Link from "next/link";
import styles from "./auth-page-frame.module.css";

export const clerkAuthAppearance = {
  theme: "simple",
  variables: {
    borderRadius: "var(--radius-control)",
    colorBackground: "var(--surface)",
    colorBorder: "var(--line)",
    colorForeground: "var(--foreground)",
    colorInput: "var(--background)",
    colorInputForeground: "var(--foreground)",
    colorMuted: "var(--surface)",
    colorMutedForeground: "var(--muted)",
    colorPrimary: "var(--blue)",
    colorPrimaryForeground: "var(--background)",
    fontFamily: "var(--font-dm-sans), Arial, Helvetica, sans-serif",
    fontFamilyButtons: "var(--font-dm-sans), Arial, Helvetica, sans-serif",
    spacing: "0.875rem",
  },
  elements: {
    rootBox: {
      width: "100%",
      minWidth: 0,
    },
    cardBox: {
      width: "100%",
      minWidth: 0,
    },
    card: {
      width: "100%",
      minWidth: 0,
      padding: 0,
      border: "none",
      backgroundColor: "transparent",
      boxShadow: "none",
    },
    header: {
      display: "none",
    },
    socialButtonsBlockButton: {
      border: "1px solid var(--line)",
      backgroundColor: "var(--background)",
      color: "var(--foreground)",
    },
    formFieldInput: {
      border: "1px solid var(--line)",
      backgroundColor: "var(--background)",
      color: "var(--foreground)",
    },
    formButtonPrimary: {
      minHeight: "40px",
      backgroundColor: "var(--blue)",
      color: "var(--background)",
    },
    footerItem: {
      borderTopColor: "var(--line)",
    },
  },
} as const;

type AuthPageFrameProps = {
  children: ReactNode;
  description: string;
  title: string;
};

export function AuthPageFrame({
  children,
  description,
  title,
}: AuthPageFrameProps) {
  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <Link className={styles.brand} href="/" aria-label="ProjectPlanner home">
          <span className={styles.brandMark} aria-hidden="true">
            P
          </span>
          <span>ProjectPlanner</span>
        </Link>
        <div className={styles.heading}>
          <p className={styles.eyebrow}>Your project workspace</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {children}
        <Link className={styles.backLink} href="/">
          Continue as a guest
        </Link>
      </div>
    </main>
  );
}
