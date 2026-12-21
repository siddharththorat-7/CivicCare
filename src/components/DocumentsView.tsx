import { useRef, useState, type FormEvent } from 'react';
import { Upload, Download, Trash2, Lock } from 'lucide-react';
import type { DocumentCategory, MedicalDocument, StorageHealthResponse } from '../types/healthcare';
import { downloadPrivateDocument, deletePrivateDocument, uploadPrivateDocument } from '../lib/apiClient';

interface DocumentsViewProps {
  documents: MedicalDocument[];
  infra: StorageHealthResponse | null;
  onSaveMeta: (input: Omit<MedicalDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteMeta: (id: string) => Promise<void>;
  onRefreshInfra: () => Promise<void>;
}

const LAB_IMG = '/src/assets/images/civiccare_diagnostics_lab_1797823375826.jpg';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsView({
  documents,
  infra,
  onSaveMeta,
  onDeleteMeta,
  onRefreshInfra,
}: DocumentsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('Lab Report');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const maxMb = infra?.maxUploadSizeMb ?? 5;

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setError(null);
    setSuccess(null);

    if (selectedFile.size > maxMb * 1024 * 1024) {
      setError(`File exceeds the ${maxMb} MB free-tier upload cap.`);
      return;
    }

    setBusy(true);
    try {
      const uploaded = await uploadPrivateDocument(selectedFile);
      await onSaveMeta({
        storageKey: uploaded.storageKey,
        provider: uploaded.provider,
        originalName: uploaded.originalName,
        category,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        notes: notes.trim(),
      });
      setSelectedFile(null);
      setNotes('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSuccess(`Stored privately via ${uploaded.provider} storage adapter.`);
      await onRefreshInfra();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (docItem: MedicalDocument) => {
    setError(null);
    try {
      await downloadPrivateDocument(docItem.storageKey, docItem.originalName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download document.');
    }
  };

  const handleDelete = async (docItem: MedicalDocument) => {
    setError(null);
    try {
      await deletePrivateDocument(docItem.storageKey);
      await onDeleteMeta(docItem.id);
      await onRefreshInfra();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete document.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F1D24]">Private Documents</h1>
          <p className="text-sm text-[#4B606B] mt-1 tabular-nums">
            Authenticated backend vault · Active adapter: {infra?.activeProvider ?? 'local'} · {documents.length} files stored · Max {maxMb} MB/file
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-[#4B606B]">
          <Lock className="w-3.5 h-3.5 text-[#0B6E69]" />
          Owner-verified downloads only
        </div>
      </div>

      {error && (
        <div className="text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3">
          {error}
        </div>
      )}
      {success && (
        <div className="text-sm text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md px-4 py-3">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E2E8EC] rounded-lg overflow-hidden">
          {documents.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div className="sm:col-span-5 bg-[#DCE7E9] min-h-[180px]">
                <img
                  src={LAB_IMG}
                  alt="Minimalist medical diagnostics folder and stethoscope"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-center space-y-2">
                <h2 className="text-base font-semibold text-[#0F1D24]">No private documents uploaded yet</h2>
                <p className="text-sm text-[#4B606B] leading-relaxed">
                  Upload a sample PDF report, prescription image, or plain-text lab note. Files are kept private with UUID storage keys and swapped cleanly between local disk, Supabase Storage, and Cloudflare R2.
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F6F8F9] border-b border-[#E2E8EC] text-xs font-medium text-[#6E818B]">
                  <tr>
                    <th className="px-4 py-3">Document</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Adapter</th>
                    <th className="px-4 py-3 text-right">Size</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8EC]">
                  {documents.map((docItem) => (
                    <tr key={docItem.id} className="hover:bg-[#F6F8F9]/60 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#0F1D24] truncate max-w-xs">{docItem.originalName}</div>
                        {docItem.notes && <div className="text-xs text-[#6E818B] truncate max-w-xs">{docItem.notes}</div>}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#4B606B] whitespace-nowrap">{docItem.category}</td>
                      <td className="px-4 py-3.5 text-xs font-mono text-[#4B606B] whitespace-nowrap">{docItem.provider}</td>
                      <td className="px-4 py-3.5 text-xs font-mono tabular-nums text-[#4B606B] text-right whitespace-nowrap">
                        {formatBytes(docItem.sizeBytes)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => handleDownload(docItem)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0B6E69] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${docItem.originalName}`}
                          onClick={() => handleDelete(docItem)}
                          className="inline-flex items-center p-1 text-[#6E818B] hover:text-[#991B1B]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form onSubmit={handleUpload} className="lg:col-span-4 bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#0F1D24]">
            <Upload className="w-4 h-4 text-[#0B6E69]" />
            <h2 className="text-base font-semibold">Upload fictional report</h2>
          </div>
          <label className="block space-y-1 text-xs text-[#4B606B]">
            <span>Document category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              className="w-full h-10 px-3 text-sm text-[#0F1D24] bg-white border border-[#E2E8EC] rounded-md"
            >
              {(['Lab Report', 'Prescription', 'Diagnostic Document', 'Patient Upload'] as DocumentCategory[]).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-xs text-[#4B606B]">
            <span>Select PDF, PNG, JPG, or TXT (max {maxMb} MB)</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[#4B606B] file:mr-3 file:py-2 file:px-3 file:rounded-md file:border file:border-[#E2E8EC] file:bg-[#F6F8F9] file:text-xs file:font-medium file:text-[#0F1D24]"
            />
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional description (do not upload real PHI)"
            className="w-full p-3 text-sm border border-[#E2E8EC] rounded-md"
          />
          <button
            type="submit"
            disabled={busy || !selectedFile}
            className="w-full py-2.5 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-50 transition-colors"
          >
            {busy ? 'Uploading...' : 'Upload privately'}
          </button>
          <p className="text-xs text-[#6E818B] leading-relaxed">
            Storage provider is selected server-side via <span className="font-mono">STORAGE_PROVIDER</span> (<span className="font-mono">local</span>, <span className="font-mono">supabase</span>, or <span className="font-mono">r2</span>).
          </p>
        </form>
      </div>
    </div>
  );
}
