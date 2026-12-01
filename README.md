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
admin page for root admins. Root admins can grant or revoke additional
non-root admin roles in the admin page; root IDs remain environment-managed
and cannot be changed there.

The admin page supports aggregate usage metrics, reversible user suspension,
read-only access to user project contents, and editable site branding, sign-up,
Guided Discovery, and daily AI request limits. Admin project access and account
actions are recorded in the MongoDB `adminAuditLogs` collection.

## Gemini-powered discovery and planning

Set `GEMINI_API_KEY` in the server environment to enable optional plan
suggestions, generated discovery questions, and the project-only chat;
`GEMINI_MODEL` can override the default `gemini-3.8-flash`. Never use a
`NEXT_PUBLIC_` prefix or save the key in MongoDB. After the user enters a project
name and description and requests discovery, one app quota request generates
six multiple-choice questions. If the configured model is temporarily
unavailable or times out (HTTP 503/504), discovery and plan suggestions try the
low-latency `gemini-3.1-flash-lite` model once. The interface shows generation
progress while waiting. The questions are displayed one per page. Once
answered, users can discuss only that project with the Gemini assistant; each
chat message and optional plan-suggestion request uses another AI request.

The discovery form explains that the project details and answers are sent to
Google Gemini. Google may use data submitted through its free tier to improve
its products; users should avoid including sensitive or confidential details.
Guests are limited by client IP and signed-in users by Clerk account ID;
identities are HMAC-hashed with the server-only `CLERK_SECRET_KEY`, raw IP
addresses are not stored, and usage counters expire automatically. The default
daily limits for new settings are 10 guest requests and 20 signed-in requests.
Admins can configure each limit from 0 to 100. Existing MongoDB settings remain
unchanged and can be adjusted on the admin page. Limits reset at 00:00 UTC. The
deployment proxy must set a trustworthy `x-real-ip` header; if unavailable,
guest requests share a single conservative limit.

Signed-in users who reach zero remaining requests can ask an admin for extra
credits. Admins can approve 5, 10, or a custom amount from 1 to 50 in the AI
credits panel; credits are account-specific and expire at the next 00:00 UTC
reset. Users can check the request status from Guided Discovery to refresh
their available quota. Requests, decisions, grants, and each use of an extra
credit are recorded in the MongoDB `adminAuditLogs` collection.

## Current scope

- Next.js App Router with TypeScript
- Dashboard, saved-project library, Quick Idea Capture, Guided Project Discovery, and Settings for appearance, local project data, and new-project defaults
- Guided Discovery includes an editable project plan, local PDF export, and browser-based saving
- Google Gemini generates a project-specific question set from the project name and description, displays one question per page, and provides a project-only discussion assistant after the questions are completed
- Optional Google Gemini plan suggestions are shown for review before application; question generation, chat messages, and suggestions use the daily guest/account quotas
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
