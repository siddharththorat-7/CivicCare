import { auth } from './firebase';
import type { StorageHealthResponse, StorageProviderName } from '../types/healthcare';

async function getBearerHeader(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function fetchInfrastructureStatus(): Promise<StorageHealthResponse> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/infrastructure/status', { headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Unable to load infrastructure status.');
  }
  return (await res.json()) as StorageHealthResponse;
}

export async function uploadPrivateDocument(file: File): Promise<{
  storageKey: string;
  provider: StorageProviderName;
  sizeBytes: number;
  mimeType: string;
  originalName: string;
}> {
  const headers = await getBearerHeader();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/documents/upload', {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'File upload failed.');
  }
  return (await res.json()) as {
    storageKey: string;
    provider: StorageProviderName;
    sizeBytes: number;
    mimeType: string;
    originalName: string;
  };
}

export async function downloadPrivateDocument(
  storageKey: string,
  originalName: string
): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/documents/${encodeURIComponent(storageKey)}/download`, {
    headers,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Unable to download document.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = originalName || storageKey;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function deletePrivateDocument(storageKey: string): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/documents/${encodeURIComponent(storageKey)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Unable to delete document file.');
  }
}

export async function requestDevOtp(): Promise<{
  mode: string;
  code: string;
  expiresAt: string;
  note: string;
}> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/auth/otp/request', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'OTP request unavailable.');
  }
  return (await res.json()) as {
    mode: string;
    code: string;
    expiresAt: string;
    note: string;
  };
}
