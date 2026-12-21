import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mammoth from "mammoth";

export const MAX_OCR_PDF_PAGES = 15;
export const MAX_OCR_BUFFER_BYTES = 20 * 1024 * 1024; // 20 MiB memory guard for OCR

export interface ExtractedChunk {
  chunkIndex: number;
  pageNumber: number | null;
  content: string;
}

export interface ExtractionResult {
  processingStatus: "completed" | "failed" | "unsupported";
  ocrStatus: "completed" | "failed" | "not_required" | "unsupported";
  extractedText: string;
  pageCount: number | null;
  chunks: ExtractedChunk[];
  errorMessage?: string;
}

/**
 * Resolves local Tesseract language files (ara.traineddata.gz, fra.traineddata.gz)
 * from installed @tesseract.js-data packages so OCR never contacts an external CDN.
 */
export function ensureLocalTessdataDir(): string {
  const targetDir = path.join(os.tmpdir(), "lexoffice-tessdata");
  fs.mkdirSync(targetDir, { recursive: true });

  const sources: Array<{ pkg: string; file: string }> = [
    { pkg: "@tesseract.js-data/ara", file: "ara.traineddata.gz" },
    { pkg: "@tesseract.js-data/fra", file: "fra.traineddata.gz" },
  ];

  for (const src of sources) {
    const destPath = path.join(targetDir, src.file);
    if (!fs.existsSync(destPath)) {
      const srcPath = path.join(
        process.cwd(),
        "node_modules",
        src.pkg,
        "4.0.0",
        src.file
      );
      if (!fs.existsSync(srcPath)) {
        throw new Error(`Local tessdata file missing: ${srcPath}`);
      }
      fs.copyFileSync(srcPath, destPath);
    }
  }

  return targetDir;
}

export function chunkTextWithPages(
  text: string,
  maxChunkChars = 1200
): ExtractedChunk[] {
  const cleaned = text.trim();
  if (!cleaned) return [];

  const pageBlocks = cleaned.split(/--- Page (\d+) ---\n?/);
  const chunks: ExtractedChunk[] = [];
  let idx = 0;

  if (pageBlocks.length > 1) {
    for (let i = 1; i < pageBlocks.length; i += 2) {
      const pageNum = Number.parseInt(pageBlocks[i], 10) || null;
      const body = (pageBlocks[i + 1] ?? "").trim();
      for (let pos = 0; pos < body.length; pos += maxChunkChars) {
        const slice = body.slice(pos, pos + maxChunkChars).trim();
        if (slice) {
          chunks.push({ chunkIndex: idx++, pageNumber: pageNum, content: slice });
        }
      }
    }
    return chunks;
  }

  for (let pos = 0; pos < cleaned.length; pos += maxChunkChars) {
    const slice = cleaned.slice(pos, pos + maxChunkChars).trim();
    if (slice) {
      chunks.push({ chunkIndex: idx++, pageNumber: 1, content: slice });
    }
  }
  return chunks;
}

async function runLocalTesseractOcr(imageBuffers: Buffer[]): Promise<string[]> {
  const langPath = ensureLocalTessdataDir();
  const { createWorker } = await import("tesseract.js");

  const worker = await createWorker(["ara", "fra"], 1, {
    langPath,
    cacheMethod: "none",
    gzip: true,
  });

  try {
    const pageTexts: string[] = [];
    for (const imgBuf of imageBuffers) {
      const { data } = await worker.recognize(imgBuf);
      pageTexts.push((data.text ?? "").trim());
    }
    return pageTexts;
  } finally {
    await worker.terminate();
  }
}

async function renderScannedPdfToPngs(
  buffer: Buffer
): Promise<{ pngs: Buffer[]; totalPages: number; truncated: boolean }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { createCanvas } = await import("@napi-rs/canvas");

  // Disable worker thread in Node/serverless to avoid worker file resolution issues
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const pagesToProcess = Math.min(totalPages, MAX_OCR_PDF_PAGES);
  const pngs: Buffer[] = [];

  try {
    for (let pageNum = 1; pageNum <= pagesToProcess; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = createCanvas(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height)
      );
      const context = canvas.getContext("2d");

      await page.render({
        canvasContext: context as unknown as CanvasRenderingContext2D,
        viewport,
        canvas: canvas as unknown as HTMLCanvasElement,
      }).promise;

      pngs.push(canvas.toBuffer("image/png"));
    }
  } finally {
    await loadingTask.destroy();
  }

  return {
    pngs,
    totalPages,
    truncated: totalPages > MAX_OCR_PDF_PAGES,
  };
}

export async function extractDocumentText(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<ExtractionResult> {
  try {
    if (
      params.mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const result = await mammoth.extractRawText({ buffer: params.buffer });
      const text = result.value.trim();
      return {
        processingStatus: "completed",
        ocrStatus: "not_required",
        extractedText: text,
        pageCount: 1,
        chunks: chunkTextWithPages(text),
      };
    }

    if (params.mimeType === "application/pdf") {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(params.buffer),
        useWorkerFetch: false,
        useSystemFonts: true,
      });

      const pdfDoc = await loadingTask.promise;
      const totalPages = pdfDoc.numPages;
      const digitalPages: string[] = [];

      try {
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
          const page = await pdfDoc.getPage(pageNum);
          const content = await page.getTextContent();
          const pageText = content.items
            .map((item) => ("str" in item ? item.str : ""))
            .join(" ")
            .trim();
          if (pageText) {
            digitalPages.push(`--- Page ${pageNum} ---\n${pageText}`);
          }
        }
      } finally {
        await loadingTask.destroy();
      }

      const digitalText = digitalPages.join("\n\n").trim();

      if (digitalText.replace(/--- Page \d+ ---/g, "").trim().length >= 15) {
        return {
          processingStatus: "completed",
          ocrStatus: "not_required",
          extractedText: digitalText,
          pageCount: totalPages,
          chunks: chunkTextWithPages(digitalText),
        };
      }

      // Scanned PDF path
      if (params.buffer.length > MAX_OCR_BUFFER_BYTES) {
        return {
          processingStatus: "failed",
          ocrStatus: "failed",
          extractedText: "",
          pageCount: totalPages,
          chunks: [],
          errorMessage: `PDF exceeds ${MAX_OCR_BUFFER_BYTES / (1024 * 1024)} MiB OCR memory limit.`,
        };
      }

      const rendered = await renderScannedPdfToPngs(params.buffer);
      const pageTexts = await runLocalTesseractOcr(rendered.pngs);
      const formatted = pageTexts
        .map((txt, i) => `--- Page ${i + 1} ---\n${txt}`)
        .join("\n\n")
        .trim();

      return {
        processingStatus: "completed",
        ocrStatus: "completed",
        extractedText: formatted,
        pageCount: rendered.totalPages,
        chunks: chunkTextWithPages(formatted),
        errorMessage: rendered.truncated
          ? `Processed first ${MAX_OCR_PDF_PAGES} of ${rendered.totalPages} pages (per-request OCR limit).`
          : undefined,
      };
    }

    if (
      params.mimeType === "image/png" ||
      params.mimeType === "image/jpeg" ||
      params.mimeType === "image/tiff"
    ) {
      if (params.buffer.length > MAX_OCR_BUFFER_BYTES) {
        return {
          processingStatus: "failed",
          ocrStatus: "failed",
          extractedText: "",
          pageCount: 1,
          chunks: [],
          errorMessage: `Image exceeds ${MAX_OCR_BUFFER_BYTES / (1024 * 1024)} MiB OCR memory limit.`,
        };
      }

      const [text] = await runLocalTesseractOcr([params.buffer]);
      const formatted = `--- Page 1 ---\n${text}`.trim();
      return {
        processingStatus: "completed",
        ocrStatus: "completed",
        extractedText: formatted,
        pageCount: 1,
        chunks: chunkTextWithPages(formatted),
      };
    }

    return {
      processingStatus: "unsupported",
      ocrStatus: "unsupported",
      extractedText: "",
      pageCount: null,
      chunks: [],
      errorMessage:
        "Legacy .doc binary format requires LibreOffice headless (not installed on this host).",
    };
  } catch (err) {
    return {
      processingStatus: "failed",
      ocrStatus: "failed",
      extractedText: "",
      pageCount: null,
      chunks: [],
      errorMessage: err instanceof Error ? err.message : "Extraction failed.",
    };
  }
}
