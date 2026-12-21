// server.ts
import "dotenv/config";
import express from "express";
import fs2 from "node:fs";
import path2 from "node:path";
import multer from "multer";
import { createServer as createViteServer } from "vite";

// server/auth/verifyFirebaseToken.ts
import crypto from "node:crypto";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "gen-lang-client-0783417794",
  appId: "1:771102236663:web:a40ae988a58ad1856d98f2",
  apiKey: "AIzaSyCCa7CP6EmAPX2Ww50Y4w2bjszqKWUPmeA",
  authDomain: "gen-lang-client-0783417794.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-c9294431-9371-458a-a213-cb0b7fa88dc3",
  storageBucket: "gen-lang-client-0783417794.firebasestorage.app",
  messagingSenderId: "771102236663",
  measurementId: "",
  oAuthClientId: "771102236663-t4j5sbsvgbqifm3ua2ihpres9vim8rqq.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// server/auth/verifyFirebaseToken.ts
var GOOGLE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var cachedCerts = {};
var certsExpiresAt = 0;
function base64UrlDecode(segment) {
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - padded.length % 4) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64");
}
async function getGooglePublicCerts() {
  const now = Date.now();
  if (Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }
  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error("Unable to fetch authentication signing certificates.");
  }
  const cacheControl = response.headers.get("cache-control") ?? "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = await response.json();
  certsExpiresAt = now + maxAgeSeconds * 1e3;
  return cachedCerts;
}
function isSafeUid(uid) {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(uid);
}
async function requireFirebaseAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const token = authHeader.slice("Bearer ".length).trim();
    const parts = token.split(".");
    if (parts.length !== 3) {
      res.status(401).json({ error: "Invalid authentication token format." });
      return;
    }
    const [headerB64, payloadB64, signatureB64] = parts;
    const header = JSON.parse(base64UrlDecode(headerB64).toString("utf8"));
    if (header.alg !== "RS256" || !header.kid) {
      res.status(401).json({ error: "Unsupported token algorithm." });
      return;
    }
    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) {
      res.status(401).json({ error: "Unknown signing key." });
      return;
    }
    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(cert, base64UrlDecode(signatureB64));
    if (!signatureValid) {
      res.status(401).json({ error: "Token signature verification failed." });
      return;
    }
    const payload = JSON.parse(base64UrlDecode(payloadB64).toString("utf8"));
    const projectId = firebase_applet_config_default.projectId;
    const nowSec = Math.floor(Date.now() / 1e3);
    const expectedIssuer = `https://securetoken.google.com/${projectId}`;
    if (payload.iss !== expectedIssuer || payload.aud !== projectId || !payload.sub || !isSafeUid(payload.sub) || typeof payload.exp !== "number" || payload.exp <= nowSec || typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
      res.status(401).json({ error: "Authentication token claims are invalid or expired." });
      return;
    }
    req.authUser = {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      emailVerified: Boolean(payload.email_verified)
    };
    next();
  } catch {
    res.status(401).json({ error: "Unable to verify authentication session." });
  }
}

// server/storage/provider.ts
import crypto2 from "node:crypto";
import fs from "node:fs";
import path from "node:path";
var SAFE_UID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
var SAFE_KEY_PATTERN = /^[a-zA-Z0-9_.-]{1,160}$/;
function assertSafeIdentifier(ownerUid, storageKey) {
  if (!SAFE_UID_PATTERN.test(ownerUid)) {
    throw new Error("Invalid owner identifier.");
  }
  if (storageKey !== void 0) {
    if (!SAFE_KEY_PATTERN.test(storageKey) || storageKey.includes("..") || storageKey.includes("/") || storageKey.includes("\\")) {
      throw new Error("Invalid storage key.");
    }
  }
}
var LocalPrivateStorageProvider = class {
  constructor(dir = process.env.LOCAL_STORAGE_DIR || "./storage/private-uploads") {
    this.name = "local";
    this.configured = true;
    this.label = "Local Private Filesystem";
    this.costNote = "Free on local disk or container volume; swap to Supabase Storage or Cloudflare R2 for multi-instance cloud hosting.";
    this.baseDir = path.resolve(dir);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }
  resolveOwnerDir(ownerUid) {
    assertSafeIdentifier(ownerUid);
    const dir = path.resolve(this.baseDir, ownerUid);
    if (!dir.startsWith(this.baseDir + path.sep)) {
      throw new Error("Access path denied.");
    }
    return dir;
  }
  resolveObjectPath(ownerUid, storageKey) {
    assertSafeIdentifier(ownerUid, storageKey);
    const ownerDir = this.resolveOwnerDir(ownerUid);
    const filePath = path.resolve(ownerDir, storageKey);
    if (!filePath.startsWith(ownerDir + path.sep)) {
      throw new Error("Access path denied.");
    }
    return filePath;
  }
  async putObject(params) {
    const safeExt = params.extension.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
    const storageKey = `${crypto2.randomUUID()}.${safeExt}`;
    const ownerDir = this.resolveOwnerDir(params.ownerUid);
    await fs.promises.mkdir(ownerDir, { recursive: true });
    const filePath = this.resolveObjectPath(params.ownerUid, storageKey);
    await fs.promises.writeFile(filePath, params.buffer, { mode: 384 });
    return {
      storageKey,
      provider: this.name,
      sizeBytes: params.buffer.length,
      mimeType: params.mimeType
    };
  }
  async readObject(params) {
    const filePath = this.resolveObjectPath(params.ownerUid, params.storageKey);
    return fs.promises.readFile(filePath);
  }
  async deleteObject(params) {
    const filePath = this.resolveObjectPath(params.ownerUid, params.storageKey);
    try {
      await fs.promises.unlink(filePath);
    } catch (err) {
      const code = err.code;
      if (code !== "ENOENT") throw err;
    }
  }
  async getUsage(ownerUid) {
    let usedBytes = 0;
    let fileCount = 0;
    const targetDir = ownerUid ? this.resolveOwnerDir(ownerUid) : this.baseDir;
    if (!fs.existsSync(targetDir)) {
      return { usedBytes: 0, fileCount: 0 };
    }
    const walk = async (dir) => {
      const entries = await fs.promises.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(full);
        } else if (entry.isFile()) {
          const stat = await fs.promises.stat(full);
          usedBytes += stat.size;
          fileCount += 1;
        }
      }
    };
    await walk(targetDir);
    return { usedBytes, fileCount };
  }
};
var SupabaseStorageProvider = class {
  constructor() {
    this.name = "supabase";
    this.label = "Supabase Storage (Free Tier: 1 GB)";
    this.costNote = "Free plan includes 1 GB private bucket storage and 2 GB bandwidth; overages require a paid Pro plan.";
    this.url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
    this.serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    this.bucket = process.env.SUPABASE_STORAGE_BUCKET || "medical-documents";
  }
  get configured() {
    return Boolean(this.url && this.serviceKey && this.bucket);
  }
  async putObject(params) {
    if (!this.configured) {
      throw new Error("Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET.");
    }
    const safeExt = params.extension.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
    const storageKey = `${crypto2.randomUUID()}.${safeExt}`;
    const objectPath = `${encodeURIComponent(params.ownerUid)}/${encodeURIComponent(storageKey)}`;
    const res = await fetch(`${this.url}/storage/v1/object/${encodeURIComponent(this.bucket)}/${objectPath}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
        "Content-Type": params.mimeType,
        "x-upsert": "false"
      },
      body: new Uint8Array(params.buffer)
    });
    if (!res.ok) {
      throw new Error("Supabase Storage upload failed.");
    }
    return {
      storageKey,
      provider: this.name,
      sizeBytes: params.buffer.length,
      mimeType: params.mimeType
    };
  }
  async readObject(params) {
    if (!this.configured) {
      throw new Error("Supabase Storage is not configured.");
    }
    assertSafeIdentifier(params.ownerUid, params.storageKey);
    const objectPath = `${encodeURIComponent(params.ownerUid)}/${encodeURIComponent(params.storageKey)}`;
    const res = await fetch(`${this.url}/storage/v1/object/authenticated/${encodeURIComponent(this.bucket)}/${objectPath}`, {
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey
      }
    });
    if (!res.ok) {
      throw new Error("Document not found in Supabase Storage.");
    }
    return Buffer.from(await res.arrayBuffer());
  }
  async deleteObject(params) {
    if (!this.configured) {
      throw new Error("Supabase Storage is not configured.");
    }
    assertSafeIdentifier(params.ownerUid, params.storageKey);
    const objectPath = `${params.ownerUid}/${params.storageKey}`;
    const res = await fetch(`${this.url}/storage/v1/object/${encodeURIComponent(this.bucket)}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prefixes: [objectPath] })
    });
    if (!res.ok) {
      throw new Error("Failed to remove document from Supabase Storage.");
    }
  }
  async getUsage() {
    return { usedBytes: 0, fileCount: 0 };
  }
};
var CloudflareR2StorageProvider = class {
  constructor() {
    this.name = "r2";
    this.label = "Cloudflare R2 (Free Tier: 10 GB/mo)";
    this.costNote = "10 GB storage and zero egress fees on the free tier; requires Cloudflare account credentials (card may be required at signup).";
  }
  get configured() {
    return Boolean(
      process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME
    );
  }
  async putObject() {
    throw new Error("Cloudflare R2 adapter requires installing @aws-sdk/client-s3 and setting R2_* environment variables.");
  }
  async readObject() {
    throw new Error("Cloudflare R2 adapter is not configured in this environment.");
  }
  async deleteObject() {
    throw new Error("Cloudflare R2 adapter is not configured in this environment.");
  }
  async getUsage() {
    return { usedBytes: 0, fileCount: 0 };
  }
};
function getStorageRegistry() {
  const local = new LocalPrivateStorageProvider();
  const supabase = new SupabaseStorageProvider();
  const r2 = new CloudflareR2StorageProvider();
  const requested = (process.env.STORAGE_PROVIDER || "local").toLowerCase();
  const map = { local, supabase, r2 };
  const candidate = map[requested] ?? local;
  const active = candidate.configured ? candidate : local;
  return {
    active,
    requested,
    all: [local, supabase, r2]
  };
}

// server/auth/otpAdapter.ts
import crypto3 from "node:crypto";
function getOtpStatus() {
  const active = (process.env.OTP_PROVIDER || "dev").toLowerCase();
  if (active === "twilio") {
    const configured = Boolean(
      process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER
    );
    return {
      active: "twilio",
      configured,
      devMode: false,
      costNote: "Paid add-on: Twilio SMS OTP bills per message segment (approx. $0.0079-$0.05+ depending on destination country)."
    };
  }
  if (active === "aws_sns") {
    return {
      active: "aws_sns",
      configured: Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY),
      devMode: false,
      costNote: "Paid add-on: AWS SNS SMS delivery incurs per-SMS and sender-ID charges after free trial credits."
    };
  }
  return {
    active: "dev",
    configured: true,
    devMode: true,
    costNote: "Zero-cost development mode: generates an in-memory test code without sending paid SMS messages."
  };
}
function generateDevOtpCode() {
  const numeric = crypto3.randomInt(1e5, 999999).toString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1e3).toISOString();
  return {
    code: numeric,
    expiresAt,
    note: "Development mode only. No SMS was dispatched and no carrier charge occurred."
  };
}

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var MAX_UPLOAD_MB = Math.min(Math.max(Number(process.env.MAX_UPLOAD_SIZE_MB || 5), 1), 10);
var MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
var FREE_TIER_STORAGE_BYTES = 1024 * 1024 * 1024;
var ALLOWED_MIME_TYPES = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "text/plain": "txt"
};
var upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Allowed formats: PDF, PNG, JPG, TXT."));
    }
  }
});
var FREE_TIER_MATRIX = [
  {
    service: "Database & Auth",
    plan: "Active Cloud Free Tier / Supabase Postgres Ready",
    allowance: "50k reads/day, 40k writes/day (or 500 MB Supabase Postgres)",
    paidWarning: "Exceeding daily free-tier ops pauses requests or requires billing upgrade."
  },
  {
    service: "Private File Storage",
    plan: "Local Private Adapter / Supabase Storage / R2",
    allowance: "1 GB Supabase Storage free or 10 GB Cloudflare R2 free",
    paidWarning: "Local disk is ephemeral on serverless hosts; configure external bucket for persistence."
  },
  {
    service: "Maps & Geolocation",
    plan: "OpenStreetMap + Leaflet + Browser Geolocation",
    allowance: "Free community tile usage under OSM fair-use policy",
    paidWarning: "Heavy traffic requires self-hosted tiles or a commercial tile plan."
  },
  {
    service: "Notifications",
    plan: "In-App Feed + FCM Web Push Ready",
    allowance: "Free Firebase Cloud Messaging delivery for web/mobile push",
    paidWarning: "SMS, WhatsApp, and transactional email services are NOT free at scale."
  },
  {
    service: "SMS OTP Verification",
    plan: "Development Simulator Active",
    allowance: "0 external SMS cost in development mode",
    paidWarning: "Production SMS OTP via Twilio / AWS SNS bills per message segment."
  },
  {
    service: "Static & Preview Hosting",
    plan: "Netlify / Render / Fly.io Free Tier + Docker",
    allowance: "100 GB Netlify bandwidth/mo (static React frontend)",
    paidWarning: "Free backend hosts may sleep after inactivity or enforce monthly CPU caps."
  }
];
function sanitizeOriginalFilename(raw) {
  const base = path2.basename(raw || "document");
  const cleaned = base.replace(/[^a-zA-Z0-9._\- ()]/g, "_").trim();
  return cleaned.slice(0, 160) || "document";
}
async function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "512kb" }));
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });
  const allowedOriginRaw = process.env.APP_URL || "";
  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      let allowed = false;
      try {
        const originUrl = new URL(origin);
        const hostHeader = req.headers["x-forwarded-host"] || req.headers.host;
        if (hostHeader && originUrl.host === hostHeader) {
          allowed = true;
        } else if (allowedOriginRaw && origin === allowedOriginRaw.replace(/\/+$/, "")) {
          allowed = true;
        }
      } catch {
        allowed = false;
      }
      if (allowed) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      }
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "civiccare-api" });
  });
  app.get(
    "/api/infrastructure/status",
    requireFirebaseAuth,
    async (req, res) => {
      try {
        const registry = getStorageRegistry();
        const ownerUsage = await registry.active.getUsage(req.authUser.uid);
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
            costNote: p.costNote
          })),
          otpProvider: getOtpStatus(),
          freeTierLimits: FREE_TIER_MATRIX
        });
      } catch {
        res.status(500).json({ error: "Failed to read infrastructure status." });
      }
    }
  );
  app.post(
    "/api/documents/upload",
    requireFirebaseAuth,
    (req, res) => {
      upload.single("file")(req, res, async (err) => {
        if (err) {
          const message = err instanceof Error ? err.message : "Upload failed validation.";
          res.status(400).json({ error: message });
          return;
        }
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: "No file uploaded." });
          return;
        }
        const ext = ALLOWED_MIME_TYPES[file.mimetype];
        if (!ext) {
          res.status(400).json({ error: "Unsupported file MIME type." });
          return;
        }
        try {
          const registry = getStorageRegistry();
          const stored = await registry.active.putObject({
            ownerUid: req.authUser.uid,
            extension: ext,
            mimeType: file.mimetype,
            buffer: file.buffer
          });
          res.status(201).json({
            ...stored,
            originalName: sanitizeOriginalFilename(file.originalname)
          });
        } catch {
          res.status(500).json({ error: "Unable to store document via active storage provider." });
        }
      });
    }
  );
  app.get(
    "/api/documents/:storageKey/download",
    requireFirebaseAuth,
    async (req, res) => {
      const storageKey = String(req.params.storageKey || "");
      if (!/^[a-zA-Z0-9_.-]{1,160}$/.test(storageKey) || storageKey.includes("..")) {
        res.status(400).json({ error: "Invalid document key." });
        return;
      }
      try {
        const registry = getStorageRegistry();
        const data = await registry.active.readObject({
          ownerUid: req.authUser.uid,
          storageKey
        });
        const ext = path2.extname(storageKey).toLowerCase();
        const mime = ext === ".pdf" ? "application/pdf" : ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "text/plain; charset=utf-8";
        res.setHeader("Content-Type", mime);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Disposition", `attachment; filename="${storageKey}"`);
        res.send(data);
      } catch {
        res.status(404).json({ error: "Document not found or access denied." });
      }
    }
  );
  app.delete(
    "/api/documents/:storageKey",
    requireFirebaseAuth,
    async (req, res) => {
      const storageKey = String(req.params.storageKey || "");
      if (!/^[a-zA-Z0-9_.-]{1,160}$/.test(storageKey) || storageKey.includes("..")) {
        res.status(400).json({ error: "Invalid document key." });
        return;
      }
      try {
        const registry = getStorageRegistry();
        await registry.active.deleteObject({
          ownerUid: req.authUser.uid,
          storageKey
        });
        res.json({ deleted: true });
      } catch {
        res.status(500).json({ error: "Unable to delete document." });
      }
    }
  );
  app.post(
    "/api/auth/otp/request",
    requireFirebaseAuth,
    (_req, res) => {
      const status = getOtpStatus();
      if (!status.devMode) {
        res.status(503).json({
          error: `External SMS OTP provider (${status.active}) requires credentials and incurs per-message costs.`
        });
        return;
      }
      const generated = generateDevOtpCode();
      res.json({
        mode: "dev",
        ...generated
      });
    }
  );
  app.get("/api/export/schema-sql", (_req, res) => {
    const schemaPath = path2.resolve("supabase/migrations/0001_initial_schema.sql");
    if (!fs2.existsSync(schemaPath)) {
      res.status(404).json({ error: "Migration schema file not found." });
      return;
    }
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="0001_initial_schema.sql"');
    res.sendFile(schemaPath);
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve("dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CivicCare server running on http://localhost:${PORT}`);
  });
}
createApp().catch((err) => {
  console.error("Failed to start CivicCare server:", err);
  process.exit(1);
});
