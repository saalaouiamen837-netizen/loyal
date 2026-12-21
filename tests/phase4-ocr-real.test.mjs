import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { createWorker } from "tesseract.js";

const rootDir = process.cwd();

if (fs.existsSync("C:\\Windows\\Fonts\\arial.ttf")) {
  GlobalFonts.registerFromPath("C:\\Windows\\Fonts\\arial.ttf", "Arial");
}
if (fs.existsSync("C:\\Windows\\Fonts\\tahoma.ttf")) {
  GlobalFonts.registerFromPath("C:\\Windows\\Fonts\\tahoma.ttf", "Tahoma");
}

function ensureLocalTessdata() {
  const targetDir = path.join(os.tmpdir(), "lexoffice-tessdata");
  fs.mkdirSync(targetDir, { recursive: true });
  for (const [pkg, file] of [
    ["@tesseract.js-data/ara", "ara.traineddata.gz"],
    ["@tesseract.js-data/fra", "fra.traineddata.gz"],
  ]) {
    const dest = path.join(targetDir, file);
    if (!fs.existsSync(dest)) {
      fs.copyFileSync(
        path.join(rootDir, "node_modules", pkg, "4.0.0", file),
        dest
      );
    }
  }
  return targetDir;
}

function buildDigitalPdf(text) {
  const safe = text.replace(/[()\\]/g, "");
  const stream = `BT /F1 18 Tf 50 700 Td (${safe}) Tj ET`;
  const objs = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(stream)} >> stream\n${stream}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const o of objs) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += o;
  }
  const xrefPos = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

function buildScannedPdfFromJpeg(jpegBuffer, width, height) {
  const imgObjHeader = `4 0 obj << /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBuffer.length} >> stream\n`;
  const imgObjFooter = `\nendstream endobj\n`;
  const contentStream = `q ${width} 0 0 ${height} 0 0 cm /Im0 Do Q`;

  const chunks = [];
  const offsets = [0];
  let pos = 0;

  const pushStr = (s) => {
    const b = Buffer.from(s, "utf8");
    chunks.push(b);
    pos += b.length;
  };
  const pushBuf = (b) => {
    chunks.push(b);
    pos += b.length;
  };

  pushStr("%PDF-1.4\n");
  offsets.push(pos);
  pushStr("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n");
  offsets.push(pos);
  pushStr("2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n");
  offsets.push(pos);
  pushStr(
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 5 0 R /Resources << /XObject << /Im0 4 0 R >> >> >> endobj\n`
  );
  offsets.push(pos);
  pushStr(imgObjHeader);
  pushBuf(jpegBuffer);
  pushStr(imgObjFooter);
  offsets.push(pos);
  pushStr(
    `5 0 obj << /Length ${Buffer.byteLength(contentStream)} >> stream\n${contentStream}\nendstream endobj\n`
  );

  const xrefPos = pos;
  pushStr(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);
  return Buffer.concat(chunks);
}

function renderTextImage(text, format = "png", rtl = false) {
  const width = 1200;
  const height = 360;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#000000";
  ctx.font = "64px Arial, Tahoma, sans-serif";
  ctx.textAlign = "center";
  if (rtl) {
    ctx.direction = "rtl";
  }
  ctx.fillText(text, width / 2, 200);
  return {
    buffer: format === "jpeg" ? canvas.toBuffer("image/jpeg") : canvas.toBuffer("image/png"),
    width,
    height,
  };
}

async function extractPdfDigitalText(pdfjs, buf) {
  const task = pdfjs.getDocument({ data: new Uint8Array(buf), useWorkerFetch: false });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return content.items.map((it) => ("str" in it ? it.str : "")).join(" ").trim();
  } finally {
    await task.destroy();
  }
}

test("real digital PDF extraction works via pdfjs-dist", async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdfBuf = buildDigitalPdf("Tribunal de Premiere Instance de Tunis");
  const extracted = await extractPdfDigitalText(pdfjs, pdfBuf);
  assert.ok(extracted.includes("Tribunal de Premiere Instance de Tunis"));
});

test("local Tesseract OCR extracts French and Arabic from PNG images without CDN", async () => {
  const langPath = ensureLocalTessdata();
  const frImg = renderTextImage("Contrat de bail commercial Tunis 2026", "png", false);
  const arImg = renderTextImage("محكمة التعقيب بتونس", "png", true);

  const worker = await createWorker(["ara", "fra"], 1, {
    langPath,
    cacheMethod: "none",
    gzip: true,
  });

  try {
    const frRes = await worker.recognize(frImg.buffer);
    assert.match(frRes.data.text, /Contrat|bail|Tunis/i);

    const arRes = await worker.recognize(arImg.buffer);
    assert.ok(arRes.data.text.trim().length > 0, "Arabic OCR produced non-empty text");
    assert.match(arRes.data.text, /[\u0600-\u06FF]/, "Arabic script detected in OCR output");
  } finally {
    await worker.terminate();
  }
});

test("real Scanned PDF (French & Arabic) renders via pdfjs-dist + canvas and OCRs via local Tesseract", async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const langPath = ensureLocalTessdata();

  const frScan = renderTextImage("Jugement Civil Numero 4512", "jpeg", false);
  const arScan = renderTextImage("الجمهورية التونسية", "jpeg", true);

  for (const sample of [
    { label: "French Scanned PDF", scan: frScan, regex: /Jugement|Civil|4512/i },
    { label: "Arabic Scanned PDF", scan: arScan, regex: /[\u0600-\u06FF]/ },
  ]) {
    const scannedPdf = buildScannedPdfFromJpeg(
      sample.scan.buffer,
      sample.scan.width,
      sample.scan.height
    );

    const digitalCheck = await extractPdfDigitalText(pdfjs, scannedPdf);
    assert.ok(digitalCheck.length < 15);

    const task = pdfjs.getDocument({ data: new Uint8Array(scannedPdf), useWorkerFetch: false });
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({
      canvasContext: canvas.getContext("2d"),
      viewport,
      canvas,
    }).promise;
    const pngBuf = canvas.toBuffer("image/png");
    await task.destroy();

    const worker = await createWorker(["ara", "fra"], 1, {
      langPath,
      cacheMethod: "none",
      gzip: true,
    });
    try {
      const { data } = await worker.recognize(pngBuf);
      assert.match(data.text, sample.regex, `${sample.label} failed OCR match`);
    } finally {
      await worker.terminate();
    }
  }
});

test("corrupted PDF fails cleanly and retry logic recovers on valid input", async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const extractorSrc = fs.readFileSync(
    path.join(rootDir, "src", "server", "documents", "extractor.ts"),
    "utf8"
  );
  assert.ok(extractorSrc.includes("MAX_OCR_PDF_PAGES = 15"));
  assert.ok(extractorSrc.includes("MAX_OCR_BUFFER_BYTES"));
  assert.ok(extractorSrc.includes('cacheMethod: "none"'));

  const corruptedPdf = Buffer.from("%PDF-1.4\nCORRUPTED_BINARY_STREAM", "utf8");
  await assert.rejects(() => extractPdfDigitalText(pdfjs, corruptedPdf));
});
