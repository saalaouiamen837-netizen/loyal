import crypto from "node:crypto";
import path from "node:path";

export const MAX_DOCUMENT_BYTES = 50 * 1024 * 1024; // 50 MiB

export const ALLOWED_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "image/jpeg",
  "image/png",
  "image/tiff",
]);

export function detectMimeFromBuffer(buffer: Buffer): string | null {
  if (buffer.length < 4) return null;

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return "application/pdf";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // TIFF: II*\0 or MM\0*
  if (
    (buffer[0] === 0x49 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x2a &&
      buffer[3] === 0x00) ||
    (buffer[0] === 0x4d &&
      buffer[1] === 0x4d &&
      buffer[2] === 0x00 &&
      buffer[3] === 0x2a)
  ) {
    return "image/tiff";
  }

  // DOCX (ZIP PK\x03\x04)
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }

  // Legacy DOC (OLE2 D0 CF 11 E0 A1 B1 1A E1)
  if (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0
  ) {
    return "application/msword";
  }

  return null;
}

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "_");
  const trimmed = base.replace(/^_+/, "").slice(0, 120);
  return trimmed || "document.bin";
}

export function buildOwnerStoragePath(params: {
  ownerUserId: string;
  documentId: string;
  versionNumber: number;
  filename: string;
}): string {
  const safeName = sanitizeFilename(params.filename);
  return `${params.ownerUserId}/${params.documentId}/v${params.versionNumber}/${safeName}`;
}

export function isValidOwnerStoragePath(
  storagePath: string,
  ownerUserId: string
): boolean {
  if (!storagePath || storagePath.includes("..") || storagePath.includes("\\")) {
    return false;
  }
  const segments = storagePath.split("/");
  return segments.length >= 4 && segments[0] === ownerUserId;
}

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function validateUploadedBuffer(params: {
  buffer: Buffer;
  claimedMime: string;
  filename: string;
}):
  | { ok: true; detectedMime: string; safeFilename: string; sha256: string }
  | { ok: false; errorCode: "empty" | "oversized" | "unsupported_mime" | "mime_mismatch" } {
  if (params.buffer.length === 0) {
    return { ok: false, errorCode: "empty" };
  }
  if (params.buffer.length > MAX_DOCUMENT_BYTES) {
    return { ok: false, errorCode: "oversized" };
  }

  const detectedMime = detectMimeFromBuffer(params.buffer);
  if (!detectedMime || !ALLOWED_DOCUMENT_MIMES.has(detectedMime)) {
    return { ok: false, errorCode: "unsupported_mime" };
  }

  // If browser sent a specific MIME (not generic octet-stream), verify it matches magic bytes
  if (
    params.claimedMime &&
    params.claimedMime !== "application/octet-stream" &&
    params.claimedMime !== detectedMime
  ) {
    return { ok: false, errorCode: "mime_mismatch" };
  }

  return {
    ok: true,
    detectedMime,
    safeFilename: sanitizeFilename(params.filename),
    sha256: computeSha256(params.buffer),
  };
}
