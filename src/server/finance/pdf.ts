import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { ArabicShaper } from "arabic-persian-reshaper";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import type { ComputedInvoiceLine } from "./money";

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

function loadArabicTtfFontBytes(): Uint8Array {
  const bundledPath = path.join(
    process.cwd(),
    "src",
    "server",
    "finance",
    "fonts",
    "tahoma.ttf"
  );
  if (fs.existsSync(bundledPath)) {
    return fs.readFileSync(bundledPath);
  }
  const winFallback = "C:\\Windows\\Fonts\\tahoma.ttf";
  if (fs.existsSync(winFallback)) {
    return fs.readFileSync(winFallback);
  }
  throw new Error("Arabic TTF font (tahoma.ttf) not found.");
}

/**
 * Shapes Arabic contextual glyphs and reorders RTL/LTR runs for pdf-lib's LTR canvas,
 * preserving numbers (e.g. 476.015) and Latin/French tokens in their natural order.
 */
export function shapeBidiForPdf(input: string | null | undefined): string {
  const raw = (input ?? "").trim();
  if (!raw) return "-";
  if (!ARABIC_CHAR_REGEX.test(raw)) {
    return raw;
  }

  const shaped = ArabicShaper.convertArabic(raw);
  // Split into Arabic runs vs non-Arabic (Latin/digits/spaces) runs
  const tokens = shaped.match(
    /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+|[^\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+/g
  );
  if (!tokens) return shaped;

  const processed = tokens.map((tok) => {
    if (ARABIC_CHAR_REGEX.test(tok)) {
      return [...tok].reverse().join("");
    }
    return tok;
  });

  return processed.reverse().join("");
}

function drawAlignedText(params: {
  page: ReturnType<PDFDocument["addPage"]>;
  text: string;
  xLeft: number;
  xRight: number;
  y: number;
  size: number;
  font: PDFFont;
  color: ReturnType<typeof rgb>;
}) {
  const isRtl = ARABIC_CHAR_REGEX.test(params.text);
  const visual = shapeBidiForPdf(params.text);
  const width = params.font.widthOfTextAtSize(visual, params.size);
  const x = isRtl ? Math.max(params.xLeft, params.xRight - width) : params.xLeft;
  params.page.drawText(visual, {
    x,
    y: params.y,
    size: params.size,
    font: params.font,
    color: params.color,
  });
}

export async function generateInvoicePdf(params: {
  invoiceNumber: string;
  status: string;
  issueDate: string;
  dueDate: string | null;
  lawyerName: string;
  officeName?: string | null;
  officeAddress?: string | null;
  clientName: string;
  caseReference: string | null;
  lines: ComputedInvoiceLine[];
  totalTnd: string;
  paidTnd: string;
  outstandingTnd: string;
  notes: string | null;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const fontBytes = loadArabicTtfFontBytes();
  const font = await pdfDoc.embedFont(fontBytes);

  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const navy = rgb(0.06, 0.14, 0.26);
  const muted = rgb(0.35, 0.4, 0.48);
  const border = rgb(0.85, 0.88, 0.92);

  let y = 785;

  drawAlignedText({
    page,
    text: "LEXOFFICE AI - مذكرة أتعاب / Facture",
    xLeft: 48,
    xRight: 547,
    y,
    size: 14,
    font,
    color: navy,
  });
  y -= 24;

  const cabinetLabel = params.officeName
    ? `${params.officeName} (${params.lawyerName})`
    : params.lawyerName;

  drawAlignedText({
    page,
    text: `المكتب / Cabinet: ${cabinetLabel}`,
    xLeft: 48,
    xRight: 547,
    y,
    size: 10,
    font,
    color: muted,
  });
  y -= 16;

  if (params.officeAddress) {
    drawAlignedText({
      page,
      text: params.officeAddress,
      xLeft: 48,
      xRight: 547,
      y,
      size: 9,
      font,
      color: muted,
    });
    y -= 16;
  }

  page.drawText(
    `Facture N°: ${params.invoiceNumber}   |   Statut: ${params.status.toUpperCase()}`,
    { x: 48, y, size: 10, font, color: navy }
  );
  y -= 16;

  page.drawText(
    `Emission: ${params.issueDate}   |   Echeance: ${params.dueDate ?? "-"}`,
    { x: 48, y, size: 9, font, color: muted }
  );
  y -= 20;

  page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1, color: border });
  y -= 20;

  drawAlignedText({
    page,
    text: `الموكل / Client: ${params.clientName}`,
    xLeft: 48,
    xRight: 547,
    y,
    size: 10,
    font,
    color: navy,
  });
  y -= 16;

  if (params.caseReference) {
    drawAlignedText({
      page,
      text: `القضية / Dossier: ${params.caseReference}`,
      xLeft: 48,
      xRight: 547,
      y,
      size: 9,
      font,
      color: muted,
    });
    y -= 16;
  }

  y -= 10;
  page.drawRectangle({ x: 48, y: y - 4, width: 499, height: 20, color: rgb(0.94, 0.96, 0.98) });
  page.drawText("Description", { x: 54, y: y + 2, size: 9, font, color: navy });
  page.drawText("Qte", { x: 330, y: y + 2, size: 9, font, color: navy });
  page.drawText("PU (TND)", { x: 385, y: y + 2, size: 9, font, color: navy });
  page.drawText("Total (TND)", { x: 465, y: y + 2, size: 9, font, color: navy });
  y -= 22;

  for (const line of params.lines) {
    if (y < 140) break;
    drawAlignedText({
      page,
      text: line.description.slice(0, 48),
      xLeft: 54,
      xRight: 320,
      y,
      size: 9,
      font,
      color: navy,
    });
    page.drawText(String(line.quantity), { x: 335, y, size: 9, font, color: navy });
    page.drawText(line.unitPriceTnd, { x: 385, y, size: 9, font, color: navy });
    page.drawText(line.lineTotalTnd, { x: 465, y, size: 9, font, color: navy });
    y -= 18;
  }

  y -= 10;
  page.drawLine({ start: { x: 300, y }, end: { x: 547, y }, thickness: 1, color: border });
  y -= 18;

  page.drawText(`Total Facture: ${params.totalTnd} TND`, {
    x: 340,
    y,
    size: 10,
    font,
    color: navy,
  });
  y -= 16;
  page.drawText(`Total Paye: ${params.paidTnd} TND`, {
    x: 340,
    y,
    size: 10,
    font,
    color: muted,
  });
  y -= 16;
  page.drawText(`Reste a payer: ${params.outstandingTnd} TND`, {
    x: 340,
    y,
    size: 11,
    font,
    color: navy,
  });

  if (params.notes) {
    y -= 28;
    drawAlignedText({
      page,
      text: `ملاحظات / Notes: ${params.notes.slice(0, 90)}`,
      xLeft: 48,
      xRight: 547,
      y,
      size: 9,
      font,
      color: muted,
    });
  }

  return pdfDoc.save();
}

export async function generatePaymentReceiptPdf(params: {
  receiptId: string;
  invoiceNumber: string;
  clientName: string;
  lawyerName: string;
  amountTnd: string;
  paidAt: string;
  method: string;
  reference: string | null;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const fontBytes = loadArabicTtfFontBytes();
  const font = await pdfDoc.embedFont(fontBytes);

  const page = pdfDoc.addPage([595.28, 420]);
  const navy = rgb(0.06, 0.14, 0.26);

  drawAlignedText({
    page,
    text: "إيصال دفع / RECU DE PAIEMENT",
    xLeft: 48,
    xRight: 547,
    y: 370,
    size: 14,
    font,
    color: navy,
  });

  const rows = [
    `المحامي / Cabinet: ${params.lawyerName}`,
    `Recu ID: ${params.receiptId}`,
    `Facture: ${params.invoiceNumber}`,
    `الموكل / Client: ${params.clientName}`,
    `Montant recu: ${params.amountTnd} TND`,
    `Date: ${params.paidAt}`,
    `Mode: ${params.method}`,
    `Reference: ${params.reference ?? "-"}`,
  ];

  let y = 325;
  for (const r of rows) {
    drawAlignedText({
      page,
      text: r,
      xLeft: 48,
      xRight: 547,
      y,
      size: 10,
      font,
      color: navy,
    });
    y -= 22;
  }

  return pdfDoc.save();
}
