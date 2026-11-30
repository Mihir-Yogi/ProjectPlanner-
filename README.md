# ProjectPlanner

ProjectPlanner is a project discovery and planning workspace. The current frontend milestone includes the Dashboard, Quick Idea Capture, and Guided Project Discovery.

## Run locally

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## MongoDB connection

Set `MONGODB_URI` in the ignored `.env.local` file to your MongoDB Atlas
connection string. The database name can be set with `MONGODB_DATABASE`; it
defaults to `projectplanner`. Keep the connection string private and never
commit `.env.local`.

The server-only MongoDB helper connects lazily and reuses its client during
development. Signed-in projects, admin-managed site settings, and admin audit
events use MongoDB. Guest projects remain in browser storage.

## Admin access

Sign in to Clerk and open `/admin`. The first signed-in visit displays your
Clerk user ID when admin access has not been configured. Add that ID to the
server-only `ADMIN_USER_IDS` environment variable; use commas to separate
multiple Clerk user IDs. Never expose this setting with a `NEXT_PUBLIC_` prefix.
Admin membership is managed through the hosting environment, not from the
admin page.

The admin page supports aggregate usage metrics, reversible user suspension,
read-only access to user project contents, and editable site branding, sign-up,
and Guided Discovery settings. Admin project access and account actions are
recorded in the MongoDB `adminAuditLogs` collection.

## Current scope

- Next.js App Router with TypeScript
- Dashboard, saved-project library, Quick Idea Capture, Guided Project Discovery, and Settings for appearance, local project data, and new-project defaults
- Guided Discovery includes an editable project plan, local PDF export, and browser-based saving
- Guided Discovery has separate idea and client paths; frontend, backend, and database choices adapt to earlier answers, and integrations follow selected features
- Guests keep projects in browser storage; signed-in users can sync projects to MongoDB and explicitly import existing guest projects
- Saved projects appear on the Dashboard and can be reopened in a project details view; the plan PDF is generated locally when requested
- Appearance and new-project preferences are saved in this browser; saved projects can be exported as JSON or cleared from Settings
- Clerk authentication protects account-backed project sync and the allowlisted admin area

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```
