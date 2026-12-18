# MV² Maths Tuition

A mobile-first, installable PWA for the teacher of MV². Built with Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth/Postgres and Vercel.

## Included

- One teacher account with email/password sign-in and database-enforced sign-up blocking after the first account.
- Private teacher workspace with bottom navigation for Dashboard, Batches, Attendance, Results, Payments and Messages.
- Batch and student management, optional parent contact numbers and WhatsApp group links.
- Single-batch and combined attendance, class cancellation records and attendance history.
- Multi-batch tests, marks, ranks and token-only report cards.
- Confirmed payment records and private token-only receipts.
- One guided Message Center for group messages. The teacher reviews, copies and sends each message manually.
- Settings for coaching name, tagline, teacher phone and address.
- Installable PWA manifest, service worker, offline page and logo-based icons.
- Light and dark appearance.

## Required environment variables

Create \`.env.local\` in the project root using the values from Supabase:

\`\`\`env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
\`\`\`

The same variable names are listed in \`.env.example\`. No service-role key or messaging provider key is required by the app.

## First teacher sign-in

1. Open the Supabase project.
2. Go to Authentication → Users and create the teacher account with an email address and password.
3. Open the website and choose Teacher portal.
4. Sign in with that email and password.

The database trigger registers the first Auth user as the teacher and blocks later account creation. Parents do not sign in. Add real batches and students from the teacher workspace; the app does not insert demo records.

## Run locally

Install the project dependencies, then run:

\`\`\`bash
npm install
npm run dev
\`\`\`

Open the local address printed by Next.js. Run \`npm run lint\` and \`npm run build\` before deployment.

## Group messaging

Each active batch can have one WhatsApp group link. Attendance, cancellation and result workflows prepare batch-specific messages in the Message Center. Announcements can use \`{batch}\`, \`{coaching_name}\` and \`{teacher_phone}\`.

The teacher taps Copy message & open group, pastes the message into WhatsApp and taps Send. The site does not send automatically and does not use the WhatsApp Cloud API, webhooks or templates. Payment receipts are private token-only links. WhatsApp messages are prepared and sent manually through the Message Center only.

## Public links and privacy

Teacher-owned tables use row-level security. Anonymous database access to tables is revoked. The only anonymous database lookups are \`get_receipt(token)\` and \`get_report_card(token)\`; each returns one record only when its unguessable token matches. Student lists and payment searches are never public.

The public home page is a presentation shell. Displaying editable coaching details and active batches there would require a separate public-safe read path, which is intentionally not enabled under the current database access rule.

## Install the PWA

Open the website in a supported mobile browser and use its browser menu to install or add the app to the home screen. The service worker provides the offline fallback page.

## Deployment

The repository is connected to Vercel. Add the two Supabase environment variables above to the Vercel project, then deploy the main branch.
