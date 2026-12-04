# Aurora — Cyber Threat Intelligence & Management Platform

Aurora is a web-based cyber threat intelligence and incident management platform designed to help teams organise threat information, monitor potential risks, maintain incident records, and understand the relationship between threats, incidents, and affected organisations.

Instead of treating every threat entry as an isolated record, Aurora provides a central workspace for recording threat profiles, tracking their status and severity, reviewing incidents, and exploring information through dashboards and analytics.

> **Project status:** Aurora is an actively developed academic/team project. The repository includes a React frontend and a Supabase-powered backend. Features described as implemented below reflect the current project scope; deployment, complete security verification, and some integrations may still require additional work.

---

## Contents

- [Overview](#overview)
- [Why Aurora?](#why-aurora)
- [Core Features](#core-features)
- [User Roles and Permissions](#user-roles-and-permissions)
- [Threats vs. Incidents](#threats-vs-incidents)
- [Application Modules](#application-modules)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Database and Migrations](#database-and-migrations)
- [Security](#security)
- [Authentication](#authentication)
- [Notifications and Webhooks](#notifications-and-webhooks)
- [Testing Checklist](#testing-checklist)
- [Current Limitations and Future Enhancements](#current-limitations-and-future-enhancements)
- [Contributing](#contributing)
- [Disclaimer](#disclaimer)

---

## Overview

Cybersecurity teams work with many kinds of information: suspicious activity, threat actors or groups, indicators, attack classifications, incidents, affected organisations, and mitigation measures. When this information is scattered across separate tools or documents, it becomes harder to maintain context and make informed decisions.

Aurora aims to bring this information into one structured application.

The platform allows authorised users to:

- Maintain structured threat profiles.
- Record and review security incidents.
- Associate threat information with organisations.
- Track severity and investigation status.
- Review activity and changes within the platform.
- Use dashboard and analytics views to understand the available information.
- Manage application users and their access according to assigned roles.

Aurora is intended as a **threat intelligence and management workspace**. It should not be described as an autonomous real-time threat-detection engine unless a separate detection integration is implemented.

## Why Aurora?

Aurora is designed around three practical goals:

1. **Centralisation:** Keep threat profiles, incidents, and organisation-related information in a common workspace.
2. **Context:** Make it easier to review how a threat relates to an incident or an organisation.
3. **Controlled access:** Give users different levels of access based on their responsibilities.

## Core Features

### 1. Threat Profile Management

Threat Profiles provide a structured place to store and maintain information about potential threats.

A profile can contain information such as:

- Threat ID and threat name
- Classification and category
- Associated organisation
- Severity
- Current status
- Description and supporting context
- Indicators
- Mitigation information
- Creation and last-updated timestamps

Users with the appropriate permissions can search, filter, review, create, and update threat profiles.

Available filtering dimensions include threat identity/name, classification, category, severity, status, and organisation, depending on the data available in the application.

### 2. Incident Management

Threats and incidents are represented as different concepts:

- A **threat** describes a potential source of risk, activity, or malicious capability.
- An **incident** describes a security event that has occurred or is being investigated.

Keeping these concepts separate helps preserve the difference between a potential risk and a recorded event. Incident records can be reviewed alongside relevant threat and organisation information.

### 3. Organisation Management

Aurora includes an Organisations area for maintaining organisation-related records and providing context for threats and incidents associated with them.

### 4. Dashboard and Analytics

The Dashboard provides an overview of information available in the platform. Analytics offers a more focused way to review patterns and summaries in the stored data.

The exact metrics shown depend on the data populated in the connected Supabase project.

### 5. Activity Logs

Activity Logs provide visibility into recorded actions and changes within the application. This helps users review platform activity and supports accountability.

### 6. User and Role Management

Administrators can manage application users and assign roles. Access is intended to follow the user's assigned role rather than relying only on frontend visibility.

### 7. Application Settings

The Settings area provides access to application-level settings and account-related options exposed by the current build.

---

## User Roles and Permissions

Aurora uses role-based access with three primary roles.

| Role | Intended access |
|---|---|
| **Admin** | Administrative access, including user and role management, along with access to the platform's management features. |
| **Analyst** | Operational access for reviewing and maintaining threat and incident information, subject to the configured policies. |
| **Viewer** | Read-only access to information that the user is permitted to view. |

The intended permission model is:

- Admins manage users and role assignments.
- Analysts work with threat and incident records.
- Viewers can inspect permitted information without making changes.

**Important:** The actual permissions are enforced by the configured Supabase database policies and application logic. The table above describes the intended role model; always verify the current SQL policies before relying on a permission in production.

---

## Threats vs. Incidents

This distinction is central to Aurora.

| Threat profile | Incident |
|---|---|
| Represents a potential source or category of risk. | Represents an event that has occurred or is under investigation. |
| Stores threat characteristics, classification, indicators, and mitigation context. | Stores details about the security event, its status, and related context. |
| Can exist before any incident is recorded. | May be associated with one or more relevant threat profiles. |

For example, a threat profile named **Cobalt-Vesper** may be used as fictional demonstration data to represent a threat entry. The name itself should not be interpreted as proof of a real-world group or incident.

---

## Application Modules

| Module | Purpose |
|---|---|
| Dashboard | High-level overview of platform information. |
| Threat Profiles | Search, filter, create, view, and update threat records. |
| Incident Archive | Review recorded security incidents. |
| Organisations | Maintain organisation-related information. |
| Analytics | Explore summaries and patterns in available data. |
| Activity Logs | Review recorded platform activity. |
| User Management | Administer user accounts and role assignments. |
| Settings | Access available application and account settings. |

---

## Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React | User interface and application views. |
| Frontend tooling | Vite | Local development server and frontend build tooling. |
| Styling | Tailwind CSS | Utility-based styling and responsive layouts. |
| Backend platform | Supabase | Managed backend services. |
| Database | PostgreSQL (through Supabase) | Persistent relational data storage. |
| Authentication | Supabase Auth | Email/password authentication and user sessions. |
| Authorisation | PostgreSQL Row Level Security (RLS) and application role checks | Restrict access to data and operations. |
| Server-side functions | Supabase Edge Functions (where configured) | Server-side workflows and integrations. |
| Email delivery integration | Resend (where configured) | Application email delivery workflows. |

Aurora does **not** require a separately started Express/Node API server for the Supabase-backed setup described here. Supabase provides the backend services used by the frontend.

---

## Architecture

At a high level, Aurora follows this flow:

```text
                 ┌─────────────────────────┐
                 │       Aurora User       │
                 └────────────┬────────────┘
                              │
                              ▼
                 ┌─────────────────────────┐
                 │     React Frontend      │
                 │     Vite + Tailwind     │
                 └────────────┬────────────┘
                              │
                    Supabase client
                              │
                              ▼
                 ┌─────────────────────────┐
                 │       Supabase          │
                 │                         │
                 │  ┌───────────────────┐  │
                 │  │   Supabase Auth   │  │
                 │  └───────────────────┘  │
                 │  ┌───────────────────┐  │
                 │  │ PostgreSQL + RLS  │  │
                 │  └───────────────────┘  │
                 │  ┌───────────────────┐  │
                 │  │ Edge Functions   │  │
                 │  │ (if configured)   │  │
                 │  └───────────────────┘  │
                 └─────────────────────────┘
                              │
                              ▼
                 ┌─────────────────────────┐
                 │ External integrations   │
                 │ such as Resend          │
                 │ (where configured)      │
                 └─────────────────────────┘
```

### Request flow

1. A user opens the Aurora frontend.
2. The frontend uses the Supabase client configured through environment variables.
3. The user signs in through Supabase Auth.
4. Authenticated requests carry the user's session credentials.
5. PostgreSQL grants and Row Level Security policies determine which records and operations the user can access.
6. Where configured, Supabase Edge Functions handle server-side workflows and integrations.

The frontend may hide controls that a role should not use, but frontend checks alone are not a security boundary. Database policies and trusted server-side checks must enforce the actual permissions.

---

## Repository Structure

The repository is organised into separate frontend and backend-related areas. The current project structure may evolve as development continues.

```text
Aurora/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── contexts/
│   │   └── ...
│   ├── public/
│   ├── package.json
│   └── ...
│
├── backend/
│   └── supabase/
│       ├── migrations/
│       ├── functions/
│       ├── seed.sql
│       ├── config.toml
│       └── README.md
│
├── .gitignore
└── README.md
```

The exact subfolders may differ in the current checkout. In particular, commit the SQL migration files and configuration needed by the team, but do not commit local Supabase temporary state or secret environment files.

---

## Getting Started

### Prerequisites

Install the following before running the project:

- Node.js (a current supported LTS version is recommended)
- npm
- Git
- Access to the Aurora Supabase project and its project URL/API key

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd Aurora
```

Replace `<YOUR_REPOSITORY_URL>` with the repository's actual Git URL.

### 2. Install frontend dependencies

```bash
cd frontend
npm install
```

### 3. Configure environment variables

Create a `.env` file in the `frontend/` directory and add the Supabase values:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_or_publishable_key
```

Use the exact variable names expected by the current frontend code. If the project is updated to use a Supabase publishable key variable, update the code and this example together.

### 4. Start the frontend

From the `frontend/` directory:

```bash
npm run dev
```

Vite will print the local development URL in the terminal (commonly `http://localhost:5173`). Open the displayed URL in a browser.

### 5. Connect the Supabase backend

The frontend expects a configured Supabase project containing the required database schema, policies, authentication configuration, and any required functions.

The SQL migrations for this project are maintained under the backend's Supabase directory. If the database has already been set up in the shared Supabase project, developers do not need to re-run all migrations every time they start the frontend.

For a fresh environment, apply the migrations in their intended order and configure the required Supabase services before testing the application. Follow the team's database setup instructions and confirm the target Supabase project before applying SQL.

---

## Environment Configuration

The frontend uses these environment variables:

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | URL of the Supabase project. |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key, or the publishable key if the client configuration has been updated accordingly. |

Example:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your_public_client_key
```

Do not put real credentials in this README or commit your `.env` file.

If an Edge Function or another trusted server-side component needs privileged credentials, configure them in the appropriate Supabase secrets/environment settings. **Never put a Supabase service-role or secret key in a `VITE_` variable or browser-side code.** Browser-exposed keys must be paired with correctly configured RLS policies.

---

## Database and Migrations

Aurora uses Supabase PostgreSQL for persistent application data.

Database migrations describe schema changes and policy/function setup in a repeatable, ordered form. The project currently has a set of 11 migrations prepared for its Supabase backend.

The migrations cover the database and backend functionality required by the project, including security-related changes and the email-delivery/webhook workflow. Consult the migration files themselves for the authoritative table definitions, constraints, triggers, functions, and policies.

### Applying migrations

For an existing shared project:

- Confirm which migrations have already been applied.
- Do not blindly execute the same migration set again.
- Apply only pending migrations, in order.
- Verify the resulting schema and policies in the Supabase Dashboard.

For a fresh project, apply the complete migration sequence in order, then configure any required secrets, authentication settings, and seed data.

### Seed data

The backend includes a `seed.sql` file for development/demo data. Use it only in the intended environment and review its contents before execution. Demo users and sample records are not production credentials or verified threat intelligence.

---

## Security

Security is a core part of Aurora because the platform handles threat and incident information and supports multiple user roles.

Security mechanisms in the project include:

- **Authentication:** Supabase Auth manages email/password sign-in and user sessions.
- **Role-based access:** Admin, Analyst, and Viewer roles determine the actions a user is intended to perform.
- **Row Level Security:** PostgreSQL RLS policies restrict access to database records based on the authenticated user and configured permissions.
- **Database-side enforcement:** Sensitive operations should be checked by database policies or trusted server-side code, not only by frontend conditions.
- **Secret management:** Privileged keys and integration secrets must remain outside the browser and source control.
- **Activity visibility:** Activity Logs support review of recorded application actions.
- **Webhook validation:** The email delivery workflow includes webhook-related security handling; its deployed configuration and signature verification should be tested before production use.

### Security responsibilities before deployment

A successful login does not by itself prove that the application is secure. Before production use, verify at least:

1. An unauthorised user cannot access protected application data.
2. A Viewer cannot create, edit, or delete records through direct API requests.
3. An Analyst cannot perform Admin-only user or role-management actions.
4. An Admin can perform the intended administrative operations.
5. RLS is enabled on every table exposed to the client and policies follow least privilege.
6. Users cannot change their own role by editing profile data or sending a direct request.
7. Secrets are not present in frontend bundles, Git history, or public files.
8. Webhook requests are authenticated/verified and invalid requests are rejected.
9. Error responses do not expose sensitive database details or credentials.

Security testing should be repeated after changes to policies, database functions, authentication, or role management.

---

## Authentication

The current authentication method is **email and password through Supabase Auth**.

Google OAuth sign-in is not currently implemented. It may be added later after the required provider configuration and callback flow are completed and tested.

User authentication and user authorisation are separate:

- Authentication establishes who has signed in.
- Authorisation determines what that signed-in user is allowed to do.

Aurora uses the assigned application role and database policies for the authorisation layer.

---

## Notifications and Webhooks

The backend includes work for an email delivery lifecycle using Resend and webhook-related processing.

The delivery workflow is designed to track delivery states such as:

- Accepted
- Queued
- Sent
- Delayed
- Bounced
- Failed

These states describe the delivery process; they do not mean that every email has necessarily been delivered successfully. Actual delivery depends on valid provider configuration, verified sender/domain settings, deployed function configuration, and successful webhook processing.

Before relying on this integration, configure the required secrets and endpoints and test both successful and invalid webhook requests.

---

## Testing Checklist

Use this checklist when validating a local or hosted build.

### Application checks

- [ ] Frontend starts successfully.
- [ ] Login and logout work.
- [ ] Protected pages behave correctly when signed out.
- [ ] Dashboard loads without unexpected errors.
- [ ] Threat profiles can be searched and filtered.
- [ ] Permitted users can create and update threat profiles.
- [ ] Incident and organisation views load correctly.
- [ ] Activity Logs display the expected records.
- [ ] User Management is available only to authorised users.

### Role and database security checks

- [ ] Admin permissions work as intended.
- [ ] Analyst permissions work as intended.
- [ ] Viewer access is read-only.
- [ ] Direct database/API requests are subject to RLS.
- [ ] Users cannot promote themselves or modify another user's role without permission.
- [ ] Unauthenticated requests cannot access protected data.

### Integration checks

- [ ] Required Supabase environment variables are configured.
- [ ] No privileged key is exposed in the frontend.
- [ ] Email delivery configuration is valid, if the integration is enabled.
- [ ] Valid webhook events are processed correctly.
- [ ] Invalid webhook requests are rejected.

Record test results and fix failures before treating a build as production-ready.

---

## Current Limitations and Future Enhancements

The following are potential next steps and should not be treated as completed functionality unless implemented and tested:

- Google OAuth sign-in.
- Full end-to-end security testing and independent review of all RLS policies.
- Production deployment of the frontend and any required Supabase functions.
- Automated tests for authentication, role permissions, and core workflows.
- More advanced threat correlation and relationship visualisation.
- Additional analytics and reporting capabilities.
- Improved operational monitoring and alerting.
- Documented backup, recovery, and production environment procedures.

Aurora's current purpose is to organise and manage threat intelligence and incident information. Automated live detection, guaranteed real-time monitoring, and attribution of real-world threat actors should not be assumed.

---

## Contributing

Contributions from team members are welcome.

A suggested workflow:

1. Pull the latest changes from the main branch.
2. Create a feature branch for your work.
3. Keep frontend, database, and backend changes organised.
4. Add a migration when a database schema or policy change is required.
5. Test the affected functionality and role permissions.
6. Commit with a clear message.
7. Push the branch and open a pull request for review.

Do not commit `.env` files, API secrets, service-role keys, personal credentials, or local temporary Supabase state.

---

## Disclaimer

Aurora is an academic/team project intended for demonstration and development of a cyber threat intelligence and incident management workflow. Sample records may be fictional or illustrative. They must not be treated as verified intelligence, security attribution, or evidence of an actual incident.

The application is not a substitute for a dedicated Security Operations Centre (SOC), endpoint detection platform, incident response team, or professional security assessment.

---

## Acknowledgements

Aurora is built using open-source frontend tooling and Supabase's managed backend platform. Refer to the respective project documentation for setup and security guidance:

- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Supabase](https://supabase.com/docs)
- [Resend](https://resend.com/docs)
