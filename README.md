# mv² Mathematics Coaching

A mobile-first coaching website and private teacher workspace built with Next.js, Supabase and Vercel.

## Features

- Public coaching homepage and private teacher sign-in.
- Batch and student management.
- Combined or single-batch attendance with present, absent and late statuses.
- Class cancellation records excluded from attendance calculations.
- One central Message Center for reviewing, editing and manually sending every WhatsApp message.
- Payment records with flexible labels, methods, optional notes and shareable receipts.
- Private teacher settings and installable PWA support.

## Environment

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Never expose a Supabase service-role or secret key in a public environment variable.

## Run locally

```bash
npm install
npm run dev
```

## First teacher account

Public sign-up is disabled. Create the teacher account from Supabase Authentication → Users, then sign in through the Teacher portal. Add real batches and students in the private workspace; no demo records are inserted.

## Privacy and messaging

Teacher-owned records are protected by row-level security. Public visitors can view coaching information and active batches. The public receipt route reveals one payment only when its unguessable receipt token is provided. It does not expose student lists or payment searches.

All WhatsApp messages are queued in `/admin/messages`. The teacher reviews and edits each message, opens WhatsApp from the Message Center, and taps Send manually; the website never sends messages automatically.

## Deployment

The repository is connected to Vercel. Commits to the main branch trigger a production deployment.
