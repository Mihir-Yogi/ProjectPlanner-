import { SignUp } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import {
  AuthPageFrame,
  clerkAuthAppearance,
} from "@/components/auth-page-frame";
import styles from "@/components/auth-page-frame.module.css";
import { getSiteSettingsOrDefault } from "@/lib/site-settings";

export default function SignUpPage() {
  return (
    <Suspense fallback={<p role="status">Loading account creation…</p>}>
      <SignUpContent />
    </Suspense>
  );
}

async function SignUpContent() {
  await auth();
  const { settings, unavailable } = await getSiteSettingsOrDefault();
  return (
    <AuthPageFrame
      title={settings.signupsEnabled ? "Create your account" : "Sign-ups are paused"}
      description={
        settings.signupsEnabled
          ? "Sign up to prepare for synced projects and expanded AI access."
          : "New account creation is temporarily unavailable. Please check back later."
      }
    >
      {unavailable ? (
        <p role="status">Using default sign-up settings because live site settings are unavailable.</p>
      ) : null}
      {settings.signupsEnabled ? (
        <Suspense fallback={<p role="status">Loading sign-up form...</p>}>
          <div className={styles.authForm}>
            <SignUp
              appearance={clerkAuthAppearance}
              routing="path"
              path="/sign-up"
              signInUrl="/sign-in"
              fallbackRedirectUrl="/"
            />
          </div>
        </Suspense>
      ) : null}
    </AuthPageFrame>
  );
}
