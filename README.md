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
development. Project persistence and authentication are not connected yet.

## Current scope

- Next.js App Router with TypeScript
- Dashboard, saved-project library, Quick Idea Capture, Guided Project Discovery, and Settings for appearance, local project data, and new-project defaults
- Guided Discovery includes an editable project plan, local PDF export, and browser-based saving
- Guided Discovery has separate idea and client paths; frontend, backend, and database choices adapt to earlier answers, and integrations follow selected features
- Discovery answers and unsaved plan edits stay in page memory and are cleared on refresh; saved projects stay in this browser's storage and are not sent to a server
- Saved projects appear on the Dashboard and can be reopened in a project details view; the plan PDF is generated locally when requested
- Appearance and new-project preferences are saved in this browser; saved projects can be exported as JSON or cleared from Settings
- MongoDB Atlas connection support is present, but project persistence,
  authentication, cross-device sync, and sample project data are not included
  yet

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```
