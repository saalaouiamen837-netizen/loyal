import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import { shapeBidiForPdf } from "@/server/finance/pdf";
import { parseMarkdownToState, type DictationSegment } from "@/lib/dictation/commands";

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

function loadFontBytes(fileName: string, winFallback: string): Uint8Array {
  const bundledPath = path.join(
    process.cwd(),
    "src",
    "server",
    "finance",
    "fonts",
    fileName
  );
  if (fs.existsSync(bundledPath)) {
    return fs.readFileSync(bundledPath);
  }
  if (fs.existsSync(winFallback)) {
    return fs.readFileSync(winFallback);
  }
  throw new Error(`Arabic TTF font (${fileName}) not found.`);
}

interface WrappedLine {
  text: string;
  bold: boolean;
}

function wrapSegmentsWords(
  segments: DictationSegment[],
  regularFont: PDFFont,
  boldFont: PDFFont,
  fontSize: number,
  maxWidth: number
): WrappedLine[] {
  const fullText = segments.map((s) => s.text).join("").trim();
  if (!fullText) return [{ text: "", bold: false }];

  // Determine line-level or run-level bold; when all non-empty segments are bold, line is bold.
  const wordTokens: Array<{ word: string; bold: boolean }> = [];
  for (const seg of segments) {
    const words = seg.text.trim().split(/\s+/).filter(Boolean);
    for (const word of words) {
      wordTokens.push({ word, bold: seg.bold });
    }
  }

  if (wordTokens.length === 0) return [{ text: "", bold: false }];

  const lines: WrappedLine[] = [];
  let currentWords: string[] = [];
  let currentBold = wordTokens[0].bold;

  for (const token of wordTokens) {
    const candidate = [...currentWords, token.word].join(" ");
    const activeFont = token.bold || currentBold ? boldFont : regularFont;
    const visualWidth = activeFont.widthOfTextAtSize(shapeBidiForPdf(candidate), fontSize);

    if ((visualWidth <= maxWidth && token.bold === currentBold) || currentWords.length === 0) {
      currentWords.push(token.word);
      currentBold = token.bold;
    } else {
      lines.push({ text: currentWords.join(" "), bold: currentBold });
      currentWords = [token.word];
      currentBold = token.bold;
    }
  }

  if (currentWords.length > 0) {
    lines.push({ text: currentWords.join(" "), bold: currentBold });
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
  const regularBytes = loadFontBytes("tahoma.ttf", "C:\\Windows\\Fonts\\tahoma.ttf");
  const regularFont = await pdfDoc.embedFont(regularBytes);

  let boldFont = regularFont;
  try {
    const boldBytes = loadFontBytes("tahomabd.ttf", "C:\\Windows\\Fonts\\tahomabd.ttf");
    boldFont = await pdfDoc.embedFont(boldBytes);
  } catch {
    boldFont = regularFont;
  }

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const marginX = 48;
  const maxWidth = pageWidth - marginX * 2;
  const navy = rgb(0.06, 0.14, 0.26);
  const pureBlack = rgb(0, 0, 0);
  const muted = rgb(0.35, 0.4, 0.48);
  const border = rgb(0.85, 0.88, 0.92);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = 785;

  const drawTextLine = (
    rawLine: string,
    yPos: number,
    size: number,
    color: ReturnType<typeof rgb>,
    useFont: PDFFont,
    forceRtl?: boolean
  ) => {
    const isRtl = forceRtl ?? ARABIC_CHAR_REGEX.test(rawLine);
    const visual = shapeBidiForPdf(rawLine);
    const textWidth = useFont.widthOfTextAtSize(visual, size);
    const x = isRtl ? Math.max(marginX, pageWidth - marginX - textWidth) : marginX;
    page.drawText(visual, { x, y: yPos, size, font: useFont, color });
  };

  // Document header
  drawTextLine(params.title, y, 15, navy, boldFont);
  y -= 22;
  drawTextLine(`${params.lawyerName}  |  ${params.exportedAt}`, y, 9, muted, regularFont);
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
  const parsed = parseMarkdownToState(params.content);

  for (const paraSegments of parsed.lines) {
    const wrapped = wrapSegmentsWords(
      paraSegments,
      regularFont,
      boldFont,
      bodySize,
      maxWidth
    );
    const paraPlain = paraSegments.map((s) => s.text).join("");
    const paraIsRtl = ARABIC_CHAR_REGEX.test(paraPlain);

    for (const line of wrapped) {
      if (y < 64) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = 785;
      }
      if (line.text !== "") {
        drawTextLine(
          line.text,
          y,
          bodySize,
          line.bold ? pureBlack : navy,
          line.bold ? boldFont : regularFont,
          paraIsRtl
        );
      }
      y -= lineHeight;
    }
    y -= 6;
  }

  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`LexOffice AI — ${idx + 1} / ${pages.length}`, {
      x: marginX,
      y: 28,
      size: 8,
      font: regularFont,
      color: muted,
    });
  });

  return pdfDoc.save();
}
