"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { SavedProject } from "@/lib/project-schema";
import type { SiteSettings } from "@/lib/site-settings";
import styles from "./admin.module.css";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  banned: boolean;
  isAdmin: boolean;
  createdAt: string;
};

type AdminUserPage = {
  users: AdminUser[];
  totalCount: number;
  offset: number;
  pageSize: number;
};

type AdminOverview = {
  userCount: number;
  projectCount: number;
};

type AdminProjectResponse = {
  user: { id: string; name: string; email: string };
  projects: SavedProject[];
  totalCount: number;
  limited: boolean;
};

type AdminAction = {
  id: string;
  actorId: string;
  action: string;
  targetId: string | null;
  details: Record<string, string | number | boolean | null> | null;
  createdAt: string;
  status: "attempted" | "succeeded" | "failed";
};

type AiCreditRequest = {
  id: string;
  userId: string;
  day: string;
  status: "pending" | "approved" | "denied";
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  grantAmount: number | null;
  grantedDay: string | null;
  adminNote: string | null;
};

type AdminRole = {
  userId: string;
  isRoot: boolean;
  assignedBy: string | null;
  assignedAt: string | null;
};

type AdminData = {
  overview: AdminOverview;
  userPage: AdminUserPage;
  settings: SiteSettings;
  aiConfigured: boolean;
  actions: AdminAction[];
};

type PanelName = "overview" | "users" | "credits" | "settings" | "admins";

async function requestAdminJson<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    cache: "no-store",
    credentials: "same-origin",
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });

  let payload: { error?: string } & T;
  try {
    payload = (await response.json()) as { error?: string } & T;
  } catch {
    throw new Error(
      `The admin request failed with status ${response.status}.`,
    );
  }

  if (!response.ok) {
    throw new Error(payload.error ?? "The admin request could not be completed.");
  }

  return payload;
}

async function fetchAdminData(offset: number): Promise<AdminData> {
  const [overview, userPage, settingsResult, auditResult] = await Promise.all([
    requestAdminJson<AdminOverview>("/api/admin/overview"),
    requestAdminJson<AdminUserPage>(`/api/admin/users?offset=${offset}`),
    requestAdminJson<{ settings: SiteSettings; aiConfigured: boolean }>(
      "/api/admin/settings",
    ),
    requestAdminJson<{ actions: AdminAction[] }>("/api/admin/audit"),
  ]);
  return {
    overview,
    userPage,
    settings: settingsResult.settings,
    aiConfigured: settingsResult.aiConfigured,
    actions: auditResult.actions,
  };
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function describeAction(action: AdminAction) {
  const descriptions: Record<string, string> = {
    list_users: "Viewed the user directory",
    view_user_projects: "Opened a user's private projects",
    ban_user: "Suspended a user account",
    unban_user: "Restored a user account",
    update_site_settings: "Updated site settings",
    list_admins: "Viewed admin roles",
    grant_admin: "Granted admin access",
    revoke_admin: "Revoked admin access",
    request_ai_credits: "Requested extra AI credits",
    list_ai_credit_requests: "Reviewed AI credit requests",
    grant_ai_credits: "Granted extra AI credits",
    deny_ai_credit_request: "Denied an AI credit request",
    use_ai_credit: "Used an extra AI credit",
  };
  return descriptions[action.action] ?? "Admin action";
}

function formatAuditDetails(details: AdminAction["details"]): string | null {
  if (!details || Object.keys(details).length === 0) {
    return null;
  }
  return Object.entries(details)
    .map(
      ([key, value]) =>
        `${key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}: ${String(value)}`,
    )
    .join(" · ");
}

function AiCreditRequestCard({
  request,
  busy,
  onResolve,
}: {
  request: AiCreditRequest;
  busy: boolean;
  onResolve: (
    requestId: string,
    action: "grant" | "deny",
    amount?: number,
  ) => void;
}) {
  const [amountChoice, setAmountChoice] = useState("5");
  const [customAmount, setCustomAmount] = useState("15");
  const amount =
    amountChoice === "custom" ? Number(customAmount) : Number(amountChoice);
  const validAmount =
    Number.isInteger(amount) && amount >= 1 && amount <= 50;

  return (
    <li className={styles.aiCreditRequest}>
      <div className={styles.aiCreditRequestHeader}>
        <div>
          <strong>
            {request.status === "pending"
              ? "Pending request"
              : `Request ${request.status}`}
          </strong>
          <p>Account {request.userId}</p>
        </div>
        <time dateTime={request.createdAt}>{formatDate(request.createdAt)}</time>
      </div>
      <p className={styles.aiCreditRequestMeta}>
        Requested {request.day} · ID {request.id}
        {typeof request.grantAmount === "number"
          ? ` · ${request.grantAmount} credits ${request.grantedDay ? `for ${request.grantedDay}` : ""}`
          : ""}
      </p>
      {request.resolvedAt ? (
        <p className={styles.aiCreditRequestMeta}>
          Decision by {request.resolvedBy ?? "admin"} ·{" "}
          {formatDate(request.resolvedAt)}
        </p>
      ) : null}
      {request.adminNote ? (
        <p className={styles.aiCreditRequestMeta}>
          Admin note: {request.adminNote}
        </p>
      ) : null}
      {request.status === "pending" ? (
        <div className={styles.aiCreditControls}>
          <label className={styles.aiCreditAmount}>
            Grant amount
            <select
              value={amountChoice}
              onChange={(event) => setAmountChoice(event.target.value)}
              disabled={busy}
            >
              <option value="5">5 credits</option>
              <option value="10">10 credits</option>
              <option value="custom">Custom (1–50)</option>
            </select>
            {amountChoice === "custom" ? (
              <input
                type="number"
                min="1"
                max="50"
                step="1"
                value={customAmount}
                onChange={(event) => setCustomAmount(event.target.value)}
                disabled={busy}
                aria-label="Custom credit amount"
              />
            ) : null}
          </label>
          <div className={styles.rowActions}>
            <button
              className={styles.primaryButton}
              type="button"
              disabled={busy || !validAmount}
              onClick={() => onResolve(request.id, "grant", amount)}
            >
              {busy ? "Saving…" : "Grant credits"}
            </button>
            <button
              className={styles.dangerButton}
              type="button"
              disabled={busy}
              onClick={() => onResolve(request.id, "deny")}
            >
              Deny
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function AdminDashboard({
  isRootAdmin,
}: {
  isRootAdmin: boolean;
}) {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState<PanelName>("overview");
  const [userOffset, setUserOffset] = useState(0);
  const [busyUserId, setBusyUserId] = useState("");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [selectedProjects, setSelectedProjects] =
    useState<AdminProjectResponse | null>(null);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState("");
  const [adminRoles, setAdminRoles] = useState<AdminRole[] | null>(null);
  const [adminRolesLoading, setAdminRolesLoading] = useState(false);
  const [adminRolesError, setAdminRolesError] = useState("");
  const [newAdminUserId, setNewAdminUserId] = useState("");
  const [adminRoleSaving, setAdminRoleSaving] = useState(false);
  const [busyAdminUserId, setBusyAdminUserId] = useState("");
  const [creditRequests, setCreditRequests] = useState<AiCreditRequest[] | null>(
    null,
  );
  const [creditRequestsLoading, setCreditRequestsLoading] = useState(false);
  const [creditRequestsError, setCreditRequestsError] = useState("");
  const [busyCreditRequestId, setBusyCreditRequestId] = useState("");

  async function loadAdminData(offset: number) {
    setLoading(true);
    setError("");

    try {
      setData(await fetchAdminData(offset));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Admin data could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchAdminData(userOffset)
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Admin data could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [userOffset]);

  useEffect(() => {
    if (panel !== "credits") {
      return;
    }

    let active = true;
    requestAdminJson<{ requests: AiCreditRequest[] }>(
      "/api/admin/ai-credits",
    )
      .then((result) => {
        if (active) {
          setCreditRequestsError("");
          setCreditRequests(result.requests);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setCreditRequestsError(
            loadError instanceof Error
              ? loadError.message
              : "AI credit requests could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setCreditRequestsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [panel]);

  function updateSettings<K extends keyof SiteSettings>(
    key: K,
    value: SiteSettings[K],
  ) {
    setData((current) =>
      current
        ? {
            ...current,
            settings: { ...current.settings, [key]: value },
          }
        : current,
    );
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) {
      return;
    }

    setSettingsSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await requestAdminJson<{
        settings: SiteSettings;
        aiConfigured: boolean;
      }>(
        "/api/admin/settings",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ settings: data.settings }),
        },
      );
      setData((current) =>
        current
          ? {
              ...current,
              settings: result.settings,
              aiConfigured: result.aiConfigured,
            }
          : current,
      );
      setNotice("Site settings saved.");
      void loadAdminData(userOffset);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Site settings could not be saved.",
      );
    } finally {
      setSettingsSaving(false);
    }
  }

  async function changeAccountStatus(user: AdminUser) {
    const action = user.banned ? "unban" : "ban";
    const message = user.banned
      ? `Restore sign-in access for ${user.name}?`
      : `Suspend ${user.name}'s sign-in access? They will be signed out.`;
    if (!window.confirm(message)) {
      return;
    }

    setBusyUserId(user.id);
    setError("");
    setNotice("");
    try {
      await requestAdminJson<{ success: boolean }>(
        `/api/admin/users/${encodeURIComponent(user.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      setNotice(
        action === "ban"
          ? `${user.name}'s account is suspended.`
          : `${user.name}'s account has been restored.`,
      );
      await loadAdminData(userOffset);
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "The account status could not be changed.",
      );
    } finally {
      setBusyUserId("");
    }
  }

  async function viewUserProjects(user: AdminUser) {
    setSelectedProjects(null);
    setProjectsError("");
    setProjectsLoading(true);
    setPanel("users");
    try {
      const result = await requestAdminJson<AdminProjectResponse>(
        `/api/admin/users/${encodeURIComponent(user.id)}/projects`,
      );
      setSelectedProjects(result);
      void loadAdminData(userOffset);
    } catch (projectError) {
      setProjectsError(
        projectError instanceof Error
          ? projectError.message
          : "The user's projects could not be loaded.",
      );
    } finally {
      setProjectsLoading(false);
    }
  }

  async function loadAdminRoles() {
    setAdminRolesLoading(true);
    setAdminRolesError("");
    try {
      const result = await requestAdminJson<{
        admins: AdminRole[];
      }>("/api/admin/admins");
      setAdminRoles(result.admins);
    } catch (loadError) {
      setAdminRolesError(
        loadError instanceof Error
          ? loadError.message
          : "Admin role assignments could not be loaded.",
      );
    } finally {
      setAdminRolesLoading(false);
    }
  }

  async function addAdminRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminRoleSaving(true);
    setAdminRolesError("");
    setNotice("");
    try {
      await requestAdminJson<{ success: boolean }>("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: newAdminUserId.trim() }),
      });
      setNewAdminUserId("");
      setNotice("Admin access granted.");
      await loadAdminRoles();
      await loadAdminData(userOffset);
    } catch (saveError) {
      setAdminRolesError(
        saveError instanceof Error
          ? saveError.message
          : "Admin access could not be granted.",
      );
    } finally {
      setAdminRoleSaving(false);
    }
  }

  async function removeAdminRole(admin: AdminRole) {
    if (
      admin.isRoot ||
      !window.confirm(`Revoke admin access for ${admin.userId}?`)
    ) {
      return;
    }

    setBusyAdminUserId(admin.userId);
    setAdminRolesError("");
    setNotice("");
    try {
      await requestAdminJson<{ success: boolean }>(
        `/api/admin/admins/${encodeURIComponent(admin.userId)}`,
        { method: "DELETE" },
      );
      setNotice(`Admin access revoked for ${admin.userId}.`);
      await loadAdminRoles();
      await loadAdminData(userOffset);
    } catch (revokeError) {
      setAdminRolesError(
        revokeError instanceof Error
          ? revokeError.message
          : "Admin access could not be revoked.",
      );
    } finally {
      setBusyAdminUserId("");
    }
  }

  async function resolveAiCreditRequest(
    requestId: string,
    action: "grant" | "deny",
    amount?: number,
  ) {
    setBusyCreditRequestId(requestId);
    setCreditRequestsError("");
    setError("");
    setNotice("");
    try {
      await requestAdminJson<{ success: boolean }>(
        `/api/admin/ai-credits/${encodeURIComponent(requestId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            ...(amount !== undefined ? { amount } : {}),
          }),
        },
      );
      setNotice(
        action === "grant"
          ? `${amount} extra AI credits were granted.`
          : "The AI credit request was denied.",
      );
    } catch (resolveError) {
      setCreditRequestsError(
        resolveError instanceof Error
          ? resolveError.message
          : "The AI credit request could not be resolved.",
      );
      setBusyCreditRequestId("");
      return;
    }

    try {
      const result = await requestAdminJson<{ requests: AiCreditRequest[] }>(
        "/api/admin/ai-credits",
      );
      setCreditRequests(result.requests);
    } catch (loadError) {
      setCreditRequestsError(
        loadError instanceof Error
          ? `Decision saved, but request history could not be refreshed: ${loadError.message}`
          : "Decision saved, but request history could not be refreshed.",
      );
    }
    void loadAdminData(userOffset);
    setBusyCreditRequestId("");
  }

  const tabItems: { id: PanelName; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "users", label: "Users & projects" },
    { id: "credits", label: "AI credits" },
    { id: "settings", label: "Site settings" },
    ...(isRootAdmin
      ? [{ id: "admins" as const, label: "Admin roles" }]
      : []),
  ];

  return (
    <main className={styles.adminPage}>
      <header className={styles.topBar}>
        <Link className={styles.adminBrand} href="/" aria-label="ProjectPlanner home">
          <span className={styles.brandMark} aria-hidden="true">
            P
          </span>
          <span>ProjectPlanner Admin</span>
        </Link>
        <Link className={styles.workspaceLink} href="/">
          Back to workspace
        </Link>
      </header>

      <div className={styles.content}>
        <header className={styles.pageHeader}>
          <div>
            <p className={styles.eyebrow}>Private control room</p>
            <h1>Admin workspace</h1>
            <p className={styles.pageDescription}>
              Manage accounts and site settings from one protected place.
            </p>
          </div>
          <span className={styles.secureBadge}>Server-verified access</span>
        </header>

        <p className={styles.privacyNote}>
          Admins can view user project contents. Project data is read-only here;
          account suspension can be reversed. Root admin membership is managed
          using the server&apos;s <code>ADMIN_USER_IDS</code> setting
          {isRootAdmin
            ? "; additional admin roles can be assigned here."
            : "."}
        </p>

        {error ? (
          <p className={styles.errorMessage} role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className={styles.successMessage} role="status">
            {notice}
          </p>
        ) : null}

        <nav className={styles.tabs} aria-label="Admin sections">
          {tabItems.map((item) => (
            <button
              className={`${styles.tab} ${
                panel === item.id ? styles.tabActive : ""
              }`}
              key={item.id}
              type="button"
              aria-current={panel === item.id ? "page" : undefined}
              onClick={() => {
                setPanel(item.id);
                if (item.id === "admins" && adminRoles === null) {
                  void loadAdminRoles();
                }
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {loading && !data ? (
          <p className={styles.loading} role="status">
            Loading admin data…
          </p>
        ) : null}

        {data && panel === "overview" ? (
          <section className={styles.panel} aria-labelledby="overview-heading">
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.eyebrow}>Platform pulse</p>
                <h2 id="overview-heading">Overview</h2>
              </div>
              <button
                className={styles.secondaryButton}
                type="button"
                onClick={() => void loadAdminData(userOffset)}
              >
                Refresh
              </button>
            </div>
            <div className={styles.metricGrid}>
              <article className={styles.metricCard}>
                <span>Registered accounts</span>
                <strong>{data.overview.userCount.toLocaleString()}</strong>
                <small>Provided by Clerk</small>
              </article>
              <article className={styles.metricCard}>
                <span>Synced projects</span>
                <strong>{data.overview.projectCount.toLocaleString()}</strong>
                <small>Guest projects remain in their browsers</small>
              </article>
              <article className={styles.metricCard}>
                <span>New registrations</span>
                <strong>{data.settings.signupsEnabled ? "Open" : "Paused"}</strong>
                <small>
                  {data.settings.signupsEnabled
                    ? "New accounts can be created"
                    : "Sign-up is disabled"}
                </small>
              </article>
            </div>

            <div className={styles.auditSection}>
              <div className={styles.sectionHeader}>
                <div>
                  <p className={styles.eyebrow}>Accountability</p>
                  <h3>Recent admin activity</h3>
                </div>
              </div>
              {data.actions.length === 0 ? (
                <p className={styles.emptyMessage}>No admin activity yet.</p>
              ) : (
                <ul className={styles.auditList}>
                  {data.actions.map((action) => {
                    const details = formatAuditDetails(action.details);
                    return (
                      <li className={styles.auditItem} key={action.id}>
                        <div>
                          <strong>{describeAction(action)}</strong>
                          <span>
                            Admin {action.actorId}
                            {action.targetId
                              ? ` · Account ${action.targetId}`
                              : ""}
                            {action.status !== "succeeded"
                              ? ` · ${action.status}`
                              : ""}
                          </span>
                          {details ? <span>{details}</span> : null}
                        </div>
                        <time dateTime={action.createdAt}>
                          {formatDate(action.createdAt)}
                        </time>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        ) : null}

        {data && panel === "credits" ? (
          <section className={styles.panel} aria-labelledby="credits-heading">
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.eyebrow}>Daily usage support</p>
                <h2 id="credits-heading">AI credit requests</h2>
                <p className={styles.pageDescription}>
                  Review requests and grant 5, 10, or up to 50 extra requests.
                  Grants expire at the next UTC daily reset.
                </p>
              </div>
              <button
                className={styles.secondaryButton}
                type="button"
                disabled={creditRequestsLoading}
                onClick={() => {
                  setCreditRequestsLoading(true);
                  setCreditRequestsError("");
                  void requestAdminJson<{ requests: AiCreditRequest[] }>(
                    "/api/admin/ai-credits",
                  )
                    .then((result) => setCreditRequests(result.requests))
                    .catch((loadError: unknown) =>
                      setCreditRequestsError(
                        loadError instanceof Error
                          ? loadError.message
                          : "AI credit requests could not be loaded.",
                      ),
                    )
                    .finally(() => setCreditRequestsLoading(false));
                }}
              >
                Refresh
              </button>
            </div>
            {creditRequestsError ? (
              <p className={styles.errorMessage} role="alert">
                {creditRequestsError}
              </p>
            ) : null}
            {creditRequestsLoading ||
            (creditRequests === null && !creditRequestsError) ? (
              <p className={styles.loading} role="status">
                Loading AI credit requests…
              </p>
            ) : creditRequests?.length ? (
              <ul className={styles.aiCreditRequestList}>
                {creditRequests.map((creditRequest) => (
                  <AiCreditRequestCard
                    key={creditRequest.id}
                    request={creditRequest}
                    busy={busyCreditRequestId === creditRequest.id}
                    onResolve={(requestId, action, amount) =>
                      void resolveAiCreditRequest(requestId, action, amount)
                    }
                  />
                ))}
              </ul>
            ) : (
              <p className={styles.emptyMessage}>
                {creditRequests === null
                  ? "AI credit requests have not loaded."
                  : "No AI credit requests have been submitted."}
              </p>
            )}
          </section>
        ) : null}

        {data && panel === "users" ? (
          <section className={styles.panel} aria-labelledby="users-heading">
            {selectedProjects ? (
              <div className={styles.projectPanel}>
                <div className={styles.sectionHeader}>
                  <div>
                    <p className={styles.eyebrow}>Read-only project access</p>
                    <h2>{selectedProjects.user.name}&apos;s projects</h2>
                    <p className={styles.projectOwner}>
                      {selectedProjects.user.email || selectedProjects.user.id}
                    </p>
                  </div>
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    onClick={() => setSelectedProjects(null)}
                  >
                    Close
                  </button>
                </div>
                {selectedProjects.projects.length === 0 ? (
                  <p className={styles.emptyMessage}>
                    This account has no synced projects.
                  </p>
                ) : (
                  <ul className={styles.projectList}>
                    {selectedProjects.projects.map((project) => (
                      <li className={styles.projectCard} key={project.id}>
                        <div className={styles.projectTitleRow}>
                          <h3>{project.title || "Untitled project"}</h3>
                          <time dateTime={project.updatedAt}>
                            Updated {formatDate(project.updatedAt)}
                          </time>
                        </div>
                        <p>{project.brief || "No project brief provided."}</p>
                        <div className={styles.projectMeta}>
                          <span>{project.projectType}</span>
                          <span>{project.mode === "idea" ? "Idea" : "Client"}</span>
                        </div>
                        {project.scope.length > 0 ? (
                          <details className={styles.projectDetails}>
                            <summary>View scope and technical plan</summary>
                            <ul>
                              {project.scope.map((item, index) => (
                                <li key={`${project.id}-scope-${index}`}>{item}</li>
                              ))}
                            </ul>
                            <dl>
                              {Object.entries(project.stack).map(([label, value]) => (
                                <div key={label}>
                                  <dt>{label}</dt>
                                  <dd>{value || "Not specified"}</dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
                {selectedProjects.limited ? (
                  <p className={styles.noticeMessage}>
                    Showing the 50 most recently updated projects.
                  </p>
                ) : null}
              </div>
            ) : null}

            {projectsLoading ? (
              <p className={styles.loading} role="status">
                Loading private project data…
              </p>
            ) : null}
            {projectsError ? (
              <p className={styles.errorMessage} role="alert">
                {projectsError}
              </p>
            ) : null}

            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.eyebrow}>Account directory</p>
                <h2 id="users-heading">Users</h2>
              </div>
              <span className={styles.countBadge}>
                {data.userPage.totalCount.toLocaleString()} total
              </span>
            </div>
            {data.userPage.users.length === 0 ? (
              <p className={styles.emptyMessage}>No user accounts found.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.userTable}>
                  <thead>
                    <tr>
                      <th scope="col">Account</th>
                      <th scope="col">Status</th>
                      <th scope="col">Joined</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.userPage.users.map((user) => (
                      <tr key={user.id}>
                        <td>
                          <strong>{user.name}</strong>
                          <span>{user.email || user.id}</span>
                        </td>
                        <td>
                          <span
                            className={`${styles.statusBadge} ${
                              user.banned ? styles.statusSuspended : styles.statusActive
                            }`}
                          >
                            {user.banned ? "Suspended" : "Active"}
                          </span>
                        </td>
                        <td>{formatDate(user.createdAt)}</td>
                        <td>
                          <div className={styles.rowActions}>
                            <button
                              className={styles.secondaryButton}
                              type="button"
                              disabled={projectsLoading}
                              onClick={() => void viewUserProjects(user)}
                            >
                              View projects
                            </button>
                            {user.isAdmin ? (
                              <span className={styles.adminProtected}>
                                Admin protected
                              </span>
                            ) : (
                              <button
                                className={
                                  user.banned
                                    ? styles.secondaryButton
                                    : styles.dangerButton
                                }
                                type="button"
                                disabled={busyUserId === user.id}
                                onClick={() => void changeAccountStatus(user)}
                              >
                                {busyUserId === user.id
                                  ? "Saving…"
                                  : user.banned
                                    ? "Restore access"
                                    : "Suspend"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className={styles.pagination}>
              <span>
                Showing {data.userPage.users.length} of{" "}
                {data.userPage.totalCount.toLocaleString()} accounts
              </span>
              <div>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  disabled={userOffset === 0 || loading}
                  onClick={() => {
                    setLoading(true);
                    setUserOffset(Math.max(0, userOffset - data.userPage.pageSize))
                  }}
                >
                  Previous
                </button>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  disabled={
                    loading ||
                    userOffset + data.userPage.pageSize >= data.userPage.totalCount
                  }
                  onClick={() =>
                    {
                      setLoading(true);
                      setUserOffset(userOffset + data.userPage.pageSize);
                    }
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {data && panel === "settings" ? (
          <section className={styles.panel} aria-labelledby="settings-heading">
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.eyebrow}>Editable without a code change</p>
                <h2 id="settings-heading">Site settings</h2>
                <p className={styles.pageDescription}>
                  Changes are stored in MongoDB and apply to the workspace.
                </p>
              </div>
            </div>
            <p className={styles.noticeMessage}>
              Google Gemini integration:{" "}
              {data.aiConfigured ? "API key configured." : "API key not configured."}{" "}
              Set <code>GEMINI_API_KEY</code> in the server environment. The
              key is never stored in MongoDB or exposed to the browser.
            </p>
            <form className={styles.settingsForm} onSubmit={saveSettings}>
              <label className={styles.textField}>
                <span>Brand name</span>
                <input
                  maxLength={80}
                  required
                  value={data.settings.brandName}
                  onChange={(event) =>
                    updateSettings("brandName", event.target.value)
                  }
                />
                <small>Shown in the workspace navigation.</small>
              </label>
              <label className={styles.textField}>
                <span>Workspace tagline</span>
                <textarea
                  maxLength={180}
                  required
                  rows={3}
                  value={data.settings.tagline}
                  onChange={(event) =>
                    updateSettings("tagline", event.target.value)
                  }
                />
                <small>Shown in the workspace navigation.</small>
              </label>
              <label className={styles.toggleField}>
                <span>
                  <strong>Allow new account sign-ups</strong>
                  <small>When off, the sign-up page is unavailable.</small>
                </span>
                <input
                  type="checkbox"
                  checked={data.settings.signupsEnabled}
                  onChange={(event) =>
                    updateSettings("signupsEnabled", event.target.checked)
                  }
                />
              </label>
              <label className={styles.toggleField}>
                <span>
                  <strong>Enable Guided Discovery</strong>
                  <small>When off, users can still use Quick Idea Capture.</small>
                </span>
                <input
                  type="checkbox"
                  checked={data.settings.guidedDiscoveryEnabled}
                  onChange={(event) =>
                    updateSettings(
                      "guidedDiscoveryEnabled",
                      event.target.checked,
                    )
                  }
                />
              </label>
              <label className={styles.textField}>
                <span>Guest AI requests per day</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  required
                  value={data.settings.guestAiRequestsPerDay}
                  onChange={(event) =>
                    updateSettings(
                      "guestAiRequestsPerDay",
                      Number(event.currentTarget.value),
                    )
                  }
                />
                <small>Set to 0 to disable AI for guests. Maximum: 100.</small>
              </label>
              <label className={styles.textField}>
                <span>Signed-in AI requests per day</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  required
                  value={data.settings.signedInAiRequestsPerDay}
                  onChange={(event) =>
                    updateSettings(
                      "signedInAiRequestsPerDay",
                      Number(event.currentTarget.value),
                    )
                  }
                />
                <small>
                  Set to 0 to disable AI for signed-in users. Maximum: 100.
                </small>
              </label>
              <div className={styles.formFooter}>
                <p>Input is validated and plain text only.</p>
                <button
                  className={styles.primaryButton}
                  type="submit"
                  disabled={settingsSaving}
                >
                  {settingsSaving ? "Saving settings…" : "Save settings"}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        {isRootAdmin && panel === "admins" ? (
          <section className={styles.panel} aria-labelledby="admins-heading">
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.eyebrow}>Protected permissions</p>
                <h2 id="admins-heading">Admin roles</h2>
                <p className={styles.pageDescription}>
                  Only root admins can change roles. Root access remains
                  protected by the server&apos;s environment allowlist.
                </p>
              </div>
              <span className={styles.secureBadge}>Root admin only</span>
            </div>

            {adminRolesError ? (
              <p className={styles.errorMessage} role="alert">
                {adminRolesError}
              </p>
            ) : null}
            {adminRolesLoading && adminRoles === null ? (
              <p className={styles.loading} role="status">
                Loading admin roles…
              </p>
            ) : null}

            <form className={styles.adminRoleForm} onSubmit={addAdminRole}>
              <label className={styles.textField}>
                <span>Grant admin access to a Clerk user ID</span>
                <input
                  autoComplete="off"
                  maxLength={64}
                  pattern="user_[A-Za-z0-9]+"
                  placeholder="user_..."
                  required
                  value={newAdminUserId}
                  onChange={(event) => setNewAdminUserId(event.target.value)}
                />
                <small>
                  The account must already exist in this Clerk instance. Never
                  grant roles to an account you have not verified.
                </small>
              </label>
              <button
                className={styles.primaryButton}
                type="submit"
                disabled={adminRoleSaving || newAdminUserId.trim().length === 0}
              >
                {adminRoleSaving ? "Granting access…" : "Grant admin access"}
              </button>
            </form>

            {adminRoles && adminRoles.length > 0 ? (
              <div className={styles.tableWrap}>
                <table className={styles.userTable}>
                  <thead>
                    <tr>
                      <th scope="col">Clerk user ID</th>
                      <th scope="col">Role</th>
                      <th scope="col">Assigned by</th>
                      <th scope="col">Assigned</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminRoles.map((admin) => (
                      <tr key={admin.userId}>
                        <td>
                          <strong>{admin.userId}</strong>
                        </td>
                        <td>
                          <span className={styles.statusBadge}>
                            {admin.isRoot ? "Root admin" : "Admin"}
                          </span>
                        </td>
                        <td>{admin.assignedBy ?? "Server allowlist"}</td>
                        <td>
                          {admin.assignedAt
                            ? formatDate(admin.assignedAt)
                            : "Server managed"}
                        </td>
                        <td>
                          {admin.isRoot ? (
                            <span className={styles.adminProtected}>
                              Protected
                            </span>
                          ) : (
                            <button
                              className={styles.dangerButton}
                              type="button"
                              disabled={busyAdminUserId === admin.userId}
                              onClick={() => void removeAdminRole(admin)}
                            >
                              {busyAdminUserId === admin.userId
                                ? "Revoking…"
                                : "Revoke"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : adminRoles && !adminRolesLoading ? (
              <p className={styles.emptyMessage}>
                No admin roles are currently assigned.
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
