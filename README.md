# mv² Mathematics Coaching

A mobile-first website and private teacher workspace for mv², with Supabase authentication and database storage.

## What is included

- Public coaching homepage with active batches and contact links.
- Private teacher sign-in.
- Batch management, including creation, editing and archiving.
- Student and parent contact records.
- Daily attendance (present, absent, late).
- Fee payment records.
- Public coaching profile settings.
- Installable PWA support and an offline fallback.

## Required environment variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Use the project's publishable key. Never put a Supabase service-role or secret key in a `NEXT_PUBLIC_` variable.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## First teacher account

Public sign-up is intentionally disabled. The first teacher account must be created by the project owner:

1. Open the Supabase project dashboard.
2. Go to **Authentication → Users**.
3. Choose **Add user → Create new user**.
4. Enter the teacher's email and a strong password. Confirm the email if the dashboard offers that option.
5. Open the website's **Teacher portal** and sign in with those credentials.

The database trigger creates the first teacher account record and default coaching settings. The database is intentionally empty: add real batches and students from the teacher workspace.

Only the first Auth user is allowed by the database trigger. Do not create extra teacher accounts.

## Data and messaging

- Teacher-owned records are protected by row-level security.
- Public visitors can read coaching settings and active batches only.
- WhatsApp links are click-to-open with prefilled text. A teacher or visitor must press Send in WhatsApp.
- Payments are recorded manually. The site does not collect UPI payments or send messages automatically.

## Deployment

The repository is connected to Vercel. Commits to the main branch trigger a production deployment.
