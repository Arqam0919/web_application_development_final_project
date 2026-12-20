# GHAR SHIELD — Project Status

Updated: 20 December 2026

## Current implementation

### Public website

- Responsive branded pages for Home, About, published Plans, plan Application/Quote, Explore/FAQs, and Contact.
- The supplied logo, custom favicon, navy-and-gold styling, and original home photos with locally served illustration fallbacks are included.
- Public plans and editable homepage/About copy are loaded from MySQL.
- Contact inquiries are validated and saved in MySQL, but the contact form does not send email notifications. EmailJS is currently used for payment submission, payment review, and policy issuance notices.

### Customer account

- Registration, login, logout, and session lookup use MySQL-backed accounts and HTTP-only session cookies.
- Protected customer pages show actual account data or explicit empty/error states.
- Customers can save properties, upload encrypted PDF/JPEG/PNG documents, submit applications for published products, report incidents under active policies, attach claim evidence, and submit payment references with encrypted receipts for manual review.
- Admin review of applications and claims records decisions and notes in audit tables.

### Administration

- Sidebar routes cover dashboard, customers, policies, applications, claims, payments, reports, website content, inquiries, staff, and settings.
- Database-backed pages include search, status filters, pagination, details, empty/error/loading states, and permitted record actions.
- Admins can create policy drafts, publish only after confirming approved terms, review claims/applications/payments, manage customer account status, update inquiry status, save inquiry replies, and edit site text. Payment approval marks a submission paid; rejection requires an audit note and allows resubmission.
- Admins can explicitly issue a policy after application approval and verified payment, select its effective date, and see scheduled/active policy status. Coverage lasts 12 months and issuance is audited.
- Website content tools support database-backed post/event drafts, publishing, editing and archiving; Explore displays only published records.
- Submitted property/claim evidence is available to authorized administrators through protected document endpoints.

### MySQL

- Added tables for accounts/sessions, properties and encrypted documents, product catalog, applications and audit events, issued policies, claims and audit events, payment records/evidence/audit history, website content, and inquiries/replies.
- The schema setup script completed against the verified local development database. The health endpoint and public policy/content reads were checked without exposing customer data.
- The local development database contains 10 clearly labeled demonstration plans in `draft` status. They use placeholder premiums and terms, are not insurance offers, and must not be published as real coverage.
- No products are published; the public policy API excludes these drafts and the Plans page correctly reports an empty state.

## Verification completed

- Frontend production build passes.
- Next.js API production build passes.
- Backend tests pass, including EmailJS delivery configuration and failure handling.
- Local API health check returned MySQL online.
- The database migration was applied idempotently; the API health endpoint reports MySQL online.
- The authenticated admin policy API returned all 10 demonstration drafts; the public policy API returned zero published products.
- Browser check confirmed the public Explore page renders database-backed publication empty states, and that protected customer routes require sign-in.
- The Vite proxy is configured for the Next.js API; start both services with `npm run dev`.

## Remaining before production

The project is database-backed, but it is not ready for live insurance or payments. In particular:

- The new payment path records external transfers and requires an administrator to verify evidence; it does not process payments or independently verify that funds reached the company. Configure EmailJS keys privately to enable notifications.
- The verified local transfer still depends on an administrator checking funds independently; no gateway or bank reconciliation is integrated.
- Email verification and password reset are not configured.
- The current local environment has a valid `APP_DATA_KEY` and EmailJS service/template/public/private keys configured. The configured bootstrap administrator was created successfully; login/session checks and all 11 administrator read endpoints passed. An encrypted-file round trip passed with the configured key. One approved test email request to the payment-review inbox was rejected by EmailJS with HTTP 403; delivery was not confirmed. The contact form stores inquiries only and does not send email.
- Malware scanning, production backups/monitoring, deployment security review, and operational procedures are not configured.
- Staff provisioning, administrator password changes, analytics date filters/exports, and media uploads need dedicated authorized APIs.
- Real policy wording, premium schedules, eligibility and exclusions must be supplied and approved before publishing a product.

Do not treat build or database connectivity checks as proof of production readiness. Use only a verified development database for schema changes; follow the README for setup and environment configuration.
