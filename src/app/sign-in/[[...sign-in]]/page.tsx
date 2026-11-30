import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import {
  AuthPageFrame,
  clerkAuthAppearance,
} from "@/components/auth-page-frame";
import styles from "@/components/auth-page-frame.module.css";

export default function SignInPage() {
  return (
    <AuthPageFrame
      title="Welcome back"
      description="Sign in to access your account and synced projects."
    >
      <Suspense fallback={<p role="status">Loading sign-in form...</p>}>
        <div className={styles.authForm}>
          <SignIn
            appearance={clerkAuthAppearance}
            routing="path"
            path="/sign-in"
            signUpUrl="/sign-up"
            fallbackRedirectUrl="/"
          />
        </div>
      </Suspense>
    </AuthPageFrame>
  );
}
