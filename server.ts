import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { requireFirebaseAuth, type AuthenticatedRequest } from './server/auth/verifyFirebaseToken.ts';
import { getStorageRegistry } from './server/storage/provider.ts';
import { generateDevOtpCode, getOtpStatus } from './server/auth/otpAdapter.ts';

const PORT = Number(process.env.PORT || 3000);
const MAX_UPLOAD_MB = Math.min(Math.max(Number(process.env.MAX_UPLOAD_SIZE_MB || 5), 1), 10);
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const FREE_TIER_STORAGE_BYTES = 1024 * 1024 * 1024; // 1 GB reference allowance (Supabase Storage free plan)

const ALLOWED_MIME_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'text/plain': 'txt',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed formats: PDF, PNG, JPG, TXT.'));
    }
  },
});

const FREE_TIER_MATRIX = [
  {
    service: 'Database & Auth',
    plan: 'Active Cloud Free Tier / Supabase Postgres Ready',
    allowance: '50k reads/day, 40k writes/day (or 500 MB Supabase Postgres)',
    paidWarning: 'Exceeding daily free-tier ops pauses requests or requires billing upgrade.',
  },
  {
    service: 'Private File Storage',
    plan: 'Local Private Adapter / Supabase Storage / R2',
    allowance: '1 GB Supabase Storage free or 10 GB Cloudflare R2 free',
    paidWarning: 'Local disk is ephemeral on serverless hosts; configure external bucket for persistence.',
  },
  {
    service: 'Maps & Geolocation',
    plan: 'OpenStreetMap + Leaflet + Browser Geolocation',
    allowance: 'Free community tile usage under OSM fair-use policy',
    paidWarning: 'Heavy traffic requires self-hosted tiles or a commercial tile plan.',
  },
  {
    service: 'Notifications',
    plan: 'In-App Feed + FCM Web Push Ready',
    allowance: 'Free Firebase Cloud Messaging delivery for web/mobile push',
    paidWarning: 'SMS, WhatsApp, and transactional email services are NOT free at scale.',
  },
  {
    service: 'SMS OTP Verification',
    plan: 'Development Simulator Active',
    allowance: '0 external SMS cost in development mode',
    paidWarning: 'Production SMS OTP via Twilio / AWS SNS bills per message segment.',
  },
  {
    service: 'Static & Preview Hosting',
    plan: 'Netlify / Render / Fly.io Free Tier + Docker',
    allowance: '100 GB Netlify bandwidth/mo (static React frontend)',
    paidWarning: 'Free backend hosts may sleep after inactivity or enforce monthly CPU caps.',
  },
];

function sanitizeOriginalFilename(raw: string): string {
  const base = path.basename(raw || 'document');
  const cleaned = base.replace(/[^a-zA-Z0-9._\- ()]/g, '_').trim();
  return cleaned.slice(0, 160) || 'document';
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Strict CORS allowlist for authenticated API calls
  const allowedOriginRaw = process.env.APP_URL || '';
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      let allowed = false;
      try {
        const originUrl = new URL(origin);
        const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
        if (hostHeader && originUrl.host === hostHeader) {
          allowed = true;
        } else if (allowedOriginRaw && origin === allowedOriginRaw.replace(/\/+$/, '')) {
          allowed = true;
        }
      } catch {
        allowed = false;
      }
      if (allowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'civiccare-api' });
  });

  app.get(
    '/api/infrastructure/status',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const registry = getStorageRegistry();
        const ownerUsage = await registry.active.getUsage(req.authUser!.uid);
        res.json({
          activeProvider: registry.active.name,
          maxUploadSizeMb: MAX_UPLOAD_MB,
          usedBytes: ownerUsage.usedBytes,
          fileCount: ownerUsage.fileCount,
          freeTierLimitBytes: FREE_TIER_STORAGE_BYTES,
          providers: registry.all.map((p) => ({
            name: p.name,
            label: p.label,
            configured: p.configured,
            costNote: p.costNote,
          })),
          otpProvider: getOtpStatus(),
          freeTierLimits: FREE_TIER_MATRIX,
        });
      } catch {
        res.status(500).json({ error: 'Failed to read infrastructure status.' });
      }
    }
  );

  app.post(
    '/api/documents/upload',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      upload.single('file')(req, res, async (err: unknown) => {
        if (err) {
          const message =
            err instanceof Error ? err.message : 'Upload failed validation.';
          res.status(400).json({ error: message });
          return;
        }

        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'No file uploaded.' });
          return;
        }

        const ext = ALLOWED_MIME_TYPES[file.mimetype];
        if (!ext) {
          res.status(400).json({ error: 'Unsupported file MIME type.' });
          return;
        }

        try {
          const registry = getStorageRegistry();
          const stored = await registry.active.putObject({
            ownerUid: req.authUser!.uid,
            extension: ext,
            mimeType: file.mimetype,
            buffer: file.buffer,
          });
          res.status(201).json({
            ...stored,
            originalName: sanitizeOriginalFilename(file.originalname),
          });
        } catch {
          res.status(500).json({ error: 'Unable to store document via active storage provider.' });
        }
      });
    }
  );

  app.get(
    '/api/documents/:storageKey/download',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const storageKey = String(req.params.storageKey || '');
      if (!/^[a-zA-Z0-9_.-]{1,160}$/.test(storageKey) || storageKey.includes('..')) {
        res.status(400).json({ error: 'Invalid document key.' });
        return;
      }

      try {
        const registry = getStorageRegistry();
        const data = await registry.active.readObject({
          ownerUid: req.authUser!.uid,
          storageKey,
        });
        const ext = path.extname(storageKey).toLowerCase();
        const mime =
          ext === '.pdf'
            ? 'application/pdf'
            : ext === '.png'
              ? 'image/png'
              : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : 'text/plain; charset=utf-8';

        res.setHeader('Content-Type', mime);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', `attachment; filename="${storageKey}"`);
        res.send(data);
      } catch {
        res.status(404).json({ error: 'Document not found or access denied.' });
      }
    }
  );

  app.delete(
    '/api/documents/:storageKey',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const storageKey = String(req.params.storageKey || '');
      if (!/^[a-zA-Z0-9_.-]{1,160}$/.test(storageKey) || storageKey.includes('..')) {
        res.status(400).json({ error: 'Invalid document key.' });
        return;
      }

      try {
        const registry = getStorageRegistry();
        await registry.active.deleteObject({
          ownerUid: req.authUser!.uid,
          storageKey,
        });
        res.json({ deleted: true });
      } catch {
        res.status(500).json({ error: 'Unable to delete document.' });
      }
    }
  );

  app.post(
    '/api/auth/otp/request',
    requireFirebaseAuth,
    (_req: AuthenticatedRequest, res: Response) => {
      const status = getOtpStatus();
      if (!status.devMode) {
        res.status(503).json({
          error: `External SMS OTP provider (${status.active}) requires credentials and incurs per-message costs.`,
        });
        return;
      }
      const generated = generateDevOtpCode();
      res.json({
        mode: 'dev',
        ...generated,
      });
    }
  );

  app.get('/api/export/schema-sql', (_req: Request, res: Response) => {
    const schemaPath = path.resolve('supabase/migrations/0001_initial_schema.sql');
    if (!fs.existsSync(schemaPath)) {
      res.status(404).json({ error: 'Migration schema file not found.' });
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="0001_initial_schema.sql"');
    res.sendFile(schemaPath);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicCare server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start CivicCare server:', err);
  process.exit(1);
});
