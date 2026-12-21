import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type StorageProviderName = 'local' | 'supabase' | 'r2';

export interface StoredObjectMeta {
  storageKey: string;
  provider: StorageProviderName;
  sizeBytes: number;
  mimeType: string;
}

export interface StorageUsageSummary {
  usedBytes: number;
  fileCount: number;
}

export interface StorageProvider {
  readonly name: StorageProviderName;
  readonly configured: boolean;
  readonly label: string;
  readonly costNote: string;
  putObject(params: {
    ownerUid: string;
    extension: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<StoredObjectMeta>;
  readObject(params: { ownerUid: string; storageKey: string }): Promise<Buffer>;
  deleteObject(params: { ownerUid: string; storageKey: string }): Promise<void>;
  getUsage(ownerUid?: string): Promise<StorageUsageSummary>;
}

const SAFE_UID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_KEY_PATTERN = /^[a-zA-Z0-9_.-]{1,160}$/;

function assertSafeIdentifier(ownerUid: string, storageKey?: string): void {
  if (!SAFE_UID_PATTERN.test(ownerUid)) {
    throw new Error('Invalid owner identifier.');
  }
  if (storageKey !== undefined) {
    if (!SAFE_KEY_PATTERN.test(storageKey) || storageKey.includes('..') || storageKey.includes('/') || storageKey.includes('\\')) {
      throw new Error('Invalid storage key.');
    }
  }
}

export class LocalPrivateStorageProvider implements StorageProvider {
  readonly name: StorageProviderName = 'local';
  readonly configured = true;
  readonly label = 'Local Private Filesystem';
  readonly costNote = 'Free on local disk or container volume; swap to Supabase Storage or Cloudflare R2 for multi-instance cloud hosting.';
  private readonly baseDir: string;

  constructor(dir = process.env.LOCAL_STORAGE_DIR || './storage/private-uploads') {
    this.baseDir = path.resolve(dir);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolveOwnerDir(ownerUid: string): string {
    assertSafeIdentifier(ownerUid);
    const dir = path.resolve(this.baseDir, ownerUid);
    if (!dir.startsWith(this.baseDir + path.sep)) {
      throw new Error('Access path denied.');
    }
    return dir;
  }

  private resolveObjectPath(ownerUid: string, storageKey: string): string {
    assertSafeIdentifier(ownerUid, storageKey);
    const ownerDir = this.resolveOwnerDir(ownerUid);
    const filePath = path.resolve(ownerDir, storageKey);
    if (!filePath.startsWith(ownerDir + path.sep)) {
      throw new Error('Access path denied.');
    }
    return filePath;
  }

  async putObject(params: {
    ownerUid: string;
    extension: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<StoredObjectMeta> {
    const safeExt = params.extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
    const storageKey = `${crypto.randomUUID()}.${safeExt}`;
    const ownerDir = this.resolveOwnerDir(params.ownerUid);
    await fs.promises.mkdir(ownerDir, { recursive: true });
    const filePath = this.resolveObjectPath(params.ownerUid, storageKey);
    await fs.promises.writeFile(filePath, params.buffer, { mode: 0o600 });

    return {
      storageKey,
      provider: this.name,
      sizeBytes: params.buffer.length,
      mimeType: params.mimeType,
    };
  }

  async readObject(params: { ownerUid: string; storageKey: string }): Promise<Buffer> {
    const filePath = this.resolveObjectPath(params.ownerUid, params.storageKey);
    return fs.promises.readFile(filePath);
  }

  async deleteObject(params: { ownerUid: string; storageKey: string }): Promise<void> {
    const filePath = this.resolveObjectPath(params.ownerUid, params.storageKey);
    try {
      await fs.promises.unlink(filePath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') throw err;
    }
  }

  async getUsage(ownerUid?: string): Promise<StorageUsageSummary> {
    let usedBytes = 0;
    let fileCount = 0;

    const targetDir = ownerUid ? this.resolveOwnerDir(ownerUid) : this.baseDir;
    if (!fs.existsSync(targetDir)) {
      return { usedBytes: 0, fileCount: 0 };
    }

    const walk = async (dir: string): Promise<void> => {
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
}

export class SupabaseStorageProvider implements StorageProvider {
  readonly name: StorageProviderName = 'supabase';
  readonly label = 'Supabase Storage (Free Tier: 1 GB)';
  readonly costNote = 'Free plan includes 1 GB private bucket storage and 2 GB bandwidth; overages require a paid Pro plan.';
  private readonly url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  private readonly serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  private readonly bucket = process.env.SUPABASE_STORAGE_BUCKET || 'medical-documents';

  get configured(): boolean {
    return Boolean(this.url && this.serviceKey && this.bucket);
  }

  async putObject(params: {
    ownerUid: string;
    extension: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<StoredObjectMeta> {
    if (!this.configured) {
      throw new Error('Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET.');
    }
    const safeExt = params.extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
    const storageKey = `${crypto.randomUUID()}.${safeExt}`;
    const objectPath = `${encodeURIComponent(params.ownerUid)}/${encodeURIComponent(storageKey)}`;
    const res = await fetch(`${this.url}/storage/v1/object/${encodeURIComponent(this.bucket)}/${objectPath}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
        'Content-Type': params.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(params.buffer),
    });
    if (!res.ok) {
      throw new Error('Supabase Storage upload failed.');
    }
    return {
      storageKey,
      provider: this.name,
      sizeBytes: params.buffer.length,
      mimeType: params.mimeType,
    };
  }

  async readObject(params: { ownerUid: string; storageKey: string }): Promise<Buffer> {
    if (!this.configured) {
      throw new Error('Supabase Storage is not configured.');
    }
    assertSafeIdentifier(params.ownerUid, params.storageKey);
    const objectPath = `${encodeURIComponent(params.ownerUid)}/${encodeURIComponent(params.storageKey)}`;
    const res = await fetch(`${this.url}/storage/v1/object/authenticated/${encodeURIComponent(this.bucket)}/${objectPath}`, {
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
      },
    });
    if (!res.ok) {
      throw new Error('Document not found in Supabase Storage.');
    }
    return Buffer.from(await res.arrayBuffer());
  }

  async deleteObject(params: { ownerUid: string; storageKey: string }): Promise<void> {
    if (!this.configured) {
      throw new Error('Supabase Storage is not configured.');
    }
    assertSafeIdentifier(params.ownerUid, params.storageKey);
    const objectPath = `${params.ownerUid}/${params.storageKey}`;
    const res = await fetch(`${this.url}/storage/v1/object/${encodeURIComponent(this.bucket)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.serviceKey}`,
        apikey: this.serviceKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: [objectPath] }),
    });
    if (!res.ok) {
      throw new Error('Failed to remove document from Supabase Storage.');
    }
  }

  async getUsage(): Promise<StorageUsageSummary> {
    return { usedBytes: 0, fileCount: 0 };
  }
}

export class CloudflareR2StorageProvider implements StorageProvider {
  readonly name: StorageProviderName = 'r2';
  readonly label = 'Cloudflare R2 (Free Tier: 10 GB/mo)';
  readonly costNote = '10 GB storage and zero egress fees on the free tier; requires Cloudflare account credentials (card may be required at signup).';

  get configured(): boolean {
    return Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        process.env.R2_BUCKET_NAME
    );
  }

  async putObject(): Promise<StoredObjectMeta> {
    throw new Error('Cloudflare R2 adapter requires installing @aws-sdk/client-s3 and setting R2_* environment variables.');
  }

  async readObject(): Promise<Buffer> {
    throw new Error('Cloudflare R2 adapter is not configured in this environment.');
  }

  async deleteObject(): Promise<void> {
    throw new Error('Cloudflare R2 adapter is not configured in this environment.');
  }

  async getUsage(): Promise<StorageUsageSummary> {
    return { usedBytes: 0, fileCount: 0 };
  }
}

export function getStorageRegistry() {
  const local = new LocalPrivateStorageProvider();
  const supabase = new SupabaseStorageProvider();
  const r2 = new CloudflareR2StorageProvider();
  const requested = (process.env.STORAGE_PROVIDER || 'local').toLowerCase() as StorageProviderName;

  const map: Record<StorageProviderName, StorageProvider> = { local, supabase, r2 };
  const candidate = map[requested] ?? local;
  const active = candidate.configured ? candidate : local;

  return {
    active,
    requested,
    all: [local, supabase, r2],
  };
}
