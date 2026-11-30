"use client";

import { UserButton, useUser } from "@clerk/nextjs";
import Link from "next/link";
import styles from "./workspace-shell.module.css";

export function AccountActions({
  signupsEnabled,
}: {
  signupsEnabled: boolean;
}) {
  const { isLoaded, isSignedIn } = useUser();

  return (
    <div className={styles.accountActions}>
      {!isLoaded ? (
        <div className={styles.signedInAccount} aria-live="polite">
          Loading account...
        </div>
      ) : isSignedIn ? (
        <div className={styles.signedInAccount}>
          <span>Account</span>
          <UserButton />
        </div>
      ) : (
        <>
          <Link className={styles.accountButton} href="/sign-in">
            Sign in
          </Link>
          {signupsEnabled ? (
            <Link
              className={`${styles.accountButton} ${styles.accountPrimary}`}
              href="/sign-up"
            >
              Create account
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}
