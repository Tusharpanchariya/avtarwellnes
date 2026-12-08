# Avtar Wellness

A personal wellness website and studio administration application built with the Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, and Supabase. Stripe Checkout and Resend are configurable.

## Develop and test

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
```

The included database test applies the real migration in local PostgreSQL (PGlite) with test-only Auth and Storage schemas. No sample events or participants are seeded into the application. Public pages run without a database and show honest empty states. Admin and online booking require configuration.

## Set up the studio

1. Create a Supabase project. Apply `supabase/migrations/202612080001_platform.sql` through the Supabase migration workflow or SQL editor. The migration creates the event catalogue, RLS policies, private participant data, transactional booking functions, ledger, outbox, and public photo bucket.
2. Create or invite an administrator in Supabase Auth and disable open sign-ups for this admin-only Auth setup. Grant the invited user access in the SQL editor. Use the user's actual UUID.

   ```sql
   insert into public.admin_roles (user_id, role)
   values ('00000000-0000-0000-0000-000000000000', 'owner');
   ```

   Add staff as `operator` if they need day-to-day access without editing bank settings, recording bank transactions, or issuing card refunds. Table policies also enforce those limits.

3. Copy `.env.example` to `.env.local` for local development and set matching Vercel variables for the deployed environment. `SUPABASE_SERVICE_ROLE_KEY` is server-only. `SITE_URL` must be the canonical HTTPS origin for deployed checkout callbacks.
4. Sign in at `/admin/login`. Use Media Library for approved public photographs. Keep attendee paperwork and private files out of the public media bucket. Enter teacher-approved biography, qualifications and portrait in Teacher Profile. Use Website Content to publish approved policies and copy. Page slugs match the public route, including home, classes, retreats, contact, journal, testimonials, past-experiences, privacy, terms and cancellation.
5. Add and preview an event. Enter dates in the stated IANA time zone, a booking deadline, capacity, price and a policy. Create weekly occurrences with the recurring count or set one-person private slots. For retreats, add room packages and day schedules after saving the parent record. Drafts stay private. Availability changes when registrants hold, confirm or cancel places.
6. For bank transfers, the owner can save participant-facing instructions in Settings. Bank payments and refunds are entered only after the funds have moved. Confirm a verified bank booking in Bookings. The payment ledger tracks deposits, scheduled instalments and balances.
7. For card payments, confirm the business and settlement currency are supported by Stripe first. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Register `/api/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `refund.created`, and `refund.updated`. Keep delayed payment methods disabled for time-limited inventory. Enable Stripe receipts if desired. Amounts are stored in currency minor units. A completed browser redirect never changes the booking or payment ledger.
8. Verify the sending domain in Resend and set `RESEND_API_KEY`, `ENQUIRY_FROM_EMAIL`, and `ENQUIRY_TO_EMAIL`. Schedule authenticated GET requests to `/api/maintenance` at a frequency your Vercel plan or scheduler supports. Send `Authorization: Bearer <CRON_SECRET>`. This expires holds, promotes the waitlist, queues overdue instalment reminders and retries email delivery. The contact form can save enquiries to the inbox even if email delivery is unavailable.
9. Set `WHATSAPP_NUMBER`, `PUBLIC_CONTACT_EMAIL`, `INSTAGRAM_URL`, and optionally `SCHEDULING_URL` to approved channels. Private slots created in the admin calendar can be booked directly. Keep any external calendar's availability aligned with the studio calendar if both are offered.
10. Deploy through the authenticated Vercel workspace using Node.js 22 or later. Apply rate limits to public registration and enquiry traffic. Use Stripe test mode and a test Supabase project to verify the payment webhook, cancellation and refund reconciliation, notification delivery, permissions, media uploads, and mobile layout before enabling production services. Set `SITE_INDEXABLE=true` once the content and launch checks are approved.

## Decisions from reference research

- The retreat catalogue uses destination and practice filters, and details keep pricing and availability visible beside the itinerary. Room packages have their own capacity limits. See [BookRetreats](https://bookretreats.com/) and [Retreat Guru](https://software.retreat.guru/).
- Registration, enquiries, deposits and balances have distinct states, with booked participants linked to their payment histories. See the [Retreat Guru host guidance](https://go.retreat.guru/marketplace-faq) and [RetreatsOS](https://retreatsos.com/features).

The existing editorial WebP files depict illustrative practice scenes. Replace them with approved business media when available.

"# avtarwellnes" 
