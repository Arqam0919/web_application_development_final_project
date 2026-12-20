# GHAR SHIELD

GHAR SHIELD is a React website and Next.js API backed by MySQL. The application includes public insurance information, customer accounts, property and evidence records, plan applications, claims, payment history, support inquiries, and an administrator workspace.

## Stack

- `apps/frontend`: React, Vite, Tailwind CSS, Lucide icons
- `apps/backend`: Next.js API routes and MySQL (`mysql2`)
- `docker-compose.yml`: optional local MySQL 8.4 service

## Local setup

1. Use Node.js 20.9 or newer and install dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `apps/backend/.env.example` to `apps/backend/.env.local`. Set the MySQL connection values, `FRONTEND_ORIGIN`, and a private 32-byte hexadecimal `APP_DATA_KEY`. Do not commit `.env.local`.

   Generate an encryption key locally with:

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. If using the optional local database, start MySQL:

   ```sh
   docker compose up -d mysql
   ```

4. Apply the idempotent schema to the intended development database:

   ```sh
   npm run db:setup
   ```

5. Configure a strong `BOOTSTRAP_ADMIN_PASSWORD` privately (16–128 characters), then create the initial administrator:

   ```sh
   npm run admin:bootstrap --workspace @gharshield/api
   ```

The bootstrap variables must use `.env.local` syntax (`NAME=value`, not `NAME:value`) in `apps/backend/.env.local`. Administrators sign in at `http://127.0.0.1:5173/#/admin/login`; the same authentication endpoint routes authorized admin accounts to the admin dashboard and does not grant admin access to customer accounts.

6. Start the frontend and API:

   ```sh
   npm run dev
   ```

The website is available at `http://127.0.0.1:5173`; the API is at `http://127.0.0.1:3001`. The frontend proxies `/api` requests to the local API.

## Database-backed features

- Registration, login, logout and session lookup use database records and secure HTTP-only cookies.
- Customers can save property records, upload encrypted PDF/JPEG/PNG files, submit applications for published products, report covered losses, and submit annual payment references with encrypted receipt evidence.
- Administrators can review customers, policies, applications, claims, payment evidence, inquiries, reports, website text and account settings. A payment remains pending until an administrator approves or rejects it; approval marks it paid and enables a printable verified receipt.
- The initial application workflow is approval → customer transfer evidence → admin payment verification → explicit admin policy issuance. Admins choose the start date; coverage lasts 12 months. Future-dated policies remain scheduled until their effective date.
- Application and claim decisions are recorded with review notes and audit history. Inquiry replies are saved to the database.
- Public plans, website text, posts and events are read from MySQL; admins can save drafts, publish or archive posts/events. No customer, revenue, claim, testimonial or payment sample records are seeded.

Check `GET /api/v1/health` for API/MySQL availability. `npm test` runs backend tests; `npm run build` builds both applications.

## Manual payment review and EmailJS

This workflow records payments made outside the website; it does not charge a card, wallet, or bank account. For a first policy, a customer submits a transaction reference and PDF/JPEG/PNG receipt after the application is approved. Admins can preview and approve or reject the evidence; only approval changes the status to `paid`. An admin then explicitly issues the 12-month policy and chooses its start date. Renewal evidence is submitted against an existing policy. Rejections require a note and allow the customer to resubmit evidence.

To send notices, configure these variables in the backend `.env.local`:

- `EMAILJS_SERVICE_ID`: the EmailJS service connected to the sending Gmail account.
- `EMAILJS_TEMPLATE_ID`: a template with its **To Email** set to `{{to_email}}`.
- `EMAILJS_PUBLIC_KEY` and `EMAILJS_PRIVATE_KEY`: EmailJS account keys. Keep the private key server-side; never add these to frontend variables.
- `PAYMENT_REVIEW_EMAIL`: inbox for new payment-submission notices.

The template receives `to_email`, `customer_name`, `event_type`, `payment_reference`, `policy_name`, `amount`, `currency`, `status`, `admin_note`, `policy_number`, `coverage_starts`, and `coverage_ends`. It is used to alert the reviewer on submission and notify the customer after payment review or policy issuance. Email failure is reported in the application; it does not undo a saved review or issuance.

## Production setup still required

Manual admin verification is not a payment provider and is not proof that external funds were received. Before live use, configure and privately back up `APP_DATA_KEY`, add the EmailJS public/private keys, verify the email template, publish verified transfer instructions and approved policy terms, and configure email verification/password recovery, malware scanning, production secret management, backups, monitoring, and deployment security controls. Staff provisioning and administrator password/notification settings are not implemented. Do not treat local builds or database connectivity as production readiness, and never publish placeholder insurance terms.
