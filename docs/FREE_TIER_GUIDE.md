# CivicCare Zero-Cost Infrastructure & Free-Tier Limits Guide

## 1. Free-Tier Architecture Overview

| Layer | Active Preview Implementation | Portable Self-Host Alternative | Free-Tier Allowance |
| :--- | :--- | :--- | :--- |
| Database | Cloud Firestore (Free Tier) | Supabase PostgreSQL Free Plan (`supabase/migrations/0001_initial_schema.sql`) | 50k reads/day, 40k writes/day (Firestore) or 500 MB DB (Supabase) |
| Auth & RBAC | Firebase Auth (Google Sign-In) + role rules | Supabase Auth (Email + Password + RLS) | Free core auth; SMS OTP excluded |
| File Storage | Express `LocalPrivateStorageProvider` (private UUID files) | Supabase Storage (1 GB) or Cloudflare R2 (10 GB) | 1 GB–10 GB free depending on provider |
| Maps & Location | Leaflet + OpenStreetMap + Browser Geolocation | CARTO Positron / OpenTopoMap / self-hosted tiles | Community fair-use policy |
| Notifications | In-app feed + Web Push (FCM-ready) | Firebase Cloud Messaging | Free push delivery |
| Hosting | Express + Vite (Docker-ready) | Netlify (frontend) + Render/Fly.io (API) | 100 GB Netlify bandwidth/mo |

## 2. Services That May Incur Costs

- **SMS OTP Delivery**: Twilio, AWS SNS, and Supabase Phone Auth bill per SMS segment and require paid accounts for production volume. Keep `OTP_PROVIDER=dev` during development.
- **WhatsApp / Transactional Email**: Services like Resend, SendGrid, Postmark, or Meta WhatsApp Business API have strict free caps and bill beyond them. CivicCare falls back to in-app notifications.
- **File Storage Overages**: Local filesystem uploads are free on local Docker volumes, but serverless hosting disks are ephemeral. Always monitor storage quotas before switching to cloud object storage.
- **Map Tile Traffic**: Respect OpenStreetMap's tile usage policy (no heavy bulk scraping, proper attribution). Switch `VITE_MAP_PROVIDER` or host your own tiles if usage scales.

## 3. Running Locally With Docker (Zero Paid Hosting)

```bash
cp .env.example .env
docker compose up --build
```

The PostgreSQL container automatically runs `supabase/migrations/0001_initial_schema.sql` and `supabase/seed.sql` on first boot.

## 4. Production Safety Checklist

Never store real patient medical records on an unverified free-tier deployment. Before production launch, complete a dedicated review covering:

1. Data protection & healthcare regulatory compliance (e.g., HIPAA / GDPR / DPDP as applicable).
2. Automated encrypted backups and tested disaster recovery.
3. Strict least-privilege access control, audit logging, and key rotation.
4. Security penetration testing and dependency audits.
5. Signed Business Associate Agreements (BAAs) with every cloud vendor handling real PHI.
