import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  getRootAdminUserIds,
  isAdminUserId,
} from "@/lib/admin-access";
import { AdminDashboard } from "./admin-dashboard";
import styles from "./admin.module.css";

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.setupPage}>
          <p role="status">Checking admin access…</p>
        </main>
      }
    >
      <AdminAccessGate />
    </Suspense>
  );
}

async function AdminAccessGate() {
  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in?redirect_url=/admin");
  }

  const rootAdminUserIds = getRootAdminUserIds();
  if (rootAdminUserIds.size === 0) {
    return (
      <main className={styles.setupPage}>
        <div className={styles.setupCard}>
          <p className={styles.eyebrow}>Admin access</p>
          <h1>Finish admin setup</h1>
          <p>
            Add your Clerk user ID to the server-only{" "}
            <code>ADMIN_USER_IDS</code> environment variable. Separate multiple
            IDs with commas, then restart or redeploy the app.
          </p>
          <label className={styles.userIdLabel} htmlFor="admin-user-id">
            Your signed-in Clerk user ID
          </label>
          <code className={styles.userId} id="admin-user-id">
            {userId}
          </code>
          <Link className={styles.backLink} href="/">
            Return to ProjectPlanner
          </Link>
        </div>
      </main>
    );
  }

  const isAdmin = rootAdminUserIds.has(userId)
    ? true
    : await isAdminUserId(userId);
  if (!isAdmin) {
    notFound();
  }

  return <AdminDashboard isRootAdmin={rootAdminUserIds.has(userId)} />;
}
