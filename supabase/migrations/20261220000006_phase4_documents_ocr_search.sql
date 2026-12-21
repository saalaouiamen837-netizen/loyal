-- Phase 4 Migration 006: Document Categories, Processing/OCR Status, Versioning Metadata, Page Chunks & Search Index

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS processing_status text NOT NULL DEFAULT 'pending'
    CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed', 'unsupported')),
  ADD COLUMN IF NOT EXISTS ocr_status text NOT NULL DEFAULT 'pending'
    CHECK (ocr_status IN ('pending', 'processing', 'completed', 'failed', 'not_required', 'unsupported')),
  ADD COLUMN IF NOT EXISTS processing_error text,
  ADD COLUMN IF NOT EXISTS searchable_text text;

CREATE INDEX IF NOT EXISTS idx_documents_category ON public.documents(owner_user_id, category);
CREATE INDEX IF NOT EXISTS idx_documents_fts ON public.documents
  USING gin (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(searchable_text, '')));

ALTER TABLE public.document_versions
  ADD COLUMN IF NOT EXISTS original_filename text NOT NULL DEFAULT 'document',
  ADD COLUMN IF NOT EXISTS mime_type text NOT NULL DEFAULT 'application/octet-stream',
  ADD COLUMN IF NOT EXISTS sha256_hash text,
  ADD COLUMN IF NOT EXISTS processing_error text,
  ADD COLUMN IF NOT EXISTS page_count integer;

CREATE INDEX IF NOT EXISTS idx_document_versions_sha256 ON public.document_versions(owner_user_id, sha256_hash);

ALTER TABLE public.document_chunks
  ADD COLUMN IF NOT EXISTS page_number integer,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Allow DOC and TIFF in legal-documents bucket alongside PDF, DOCX, PNG, JPEG, WEBP
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/tiff'
]
WHERE id = 'legal-documents';
