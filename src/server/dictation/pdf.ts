import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { shapeBidiForPdf } from "@/server/finance/pdf";

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

function loadArabicFontBytes(): Uint8Array {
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

function wrapParagraphWords(
  paragraph: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const trimmed = paragraph.trim();
  if (!trimmed) return [""];

  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    const visualWidth = font.widthOfTextAtSize(shapeBidiForPdf(candidate), fontSize);
    if (visualWidth <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

export async function generateDictationPdf(params: {
  title: string;
  content: string;
  lawyerName: string;
  exportedAt: string;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(loadArabicFontBytes());

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const marginX = 48;
  const maxWidth = pageWidth - marginX * 2;
  const navy = rgb(0.06, 0.14, 0.26);
  const muted = rgb(0.35, 0.4, 0.48);
  const border = rgb(0.85, 0.88, 0.92);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = 785;

  const drawTextLine = (
    rawLine: string,
    yPos: number,
    size: number,
    color: ReturnType<typeof rgb>,
    forceRtl?: boolean
  ) => {
    const isRtl = forceRtl ?? ARABIC_CHAR_REGEX.test(rawLine);
    const visual = shapeBidiForPdf(rawLine);
    const textWidth = font.widthOfTextAtSize(visual, size);
    const x = isRtl ? Math.max(marginX, pageWidth - marginX - textWidth) : marginX;
    page.drawText(visual, { x, y: yPos, size, font, color });
  };

  // Document header
  drawTextLine(params.title, y, 15, navy);
  y -= 22;
  drawTextLine(`${params.lawyerName}  |  ${params.exportedAt}`, y, 9, muted);
  y -= 14;
  page.drawLine({
    start: { x: marginX, y },
    end: { x: pageWidth - marginX, y },
    thickness: 1,
    color: border,
  });
  y -= 24;

  const bodySize = 11;
  const lineHeight = 18;
  const paragraphs = params.content.split(/\r?\n/);

  for (const para of paragraphs) {
    const wrapped = wrapParagraphWords(para, font, bodySize, maxWidth);
    const paraIsRtl = ARABIC_CHAR_REGEX.test(para);

    for (const line of wrapped) {
      if (y < 64) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = 785;
      }
      if (line !== "") {
        drawTextLine(line, y, bodySize, navy, paraIsRtl);
      }
      y -= lineHeight;
    }
    // Slight paragraph spacing
    y -= 6;
  }

  // Footer page numbers
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`LexOffice AI — ${idx + 1} / ${pages.length}`, {
      x: marginX,
      y: 28,
      size: 8,
      font,
      color: muted,
    });
  });

  return pdfDoc.save();
}
