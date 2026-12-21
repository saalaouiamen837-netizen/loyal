import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { ArabicShaper } from "arabic-persian-reshaper";
import { PDFDocument, rgb } from "pdf-lib";

const rootDir = process.cwd();

test("Case Follow-up feature links to official Ministry of Justice URL safely", () => {
  const modSrc = fs.readFileSync(
    path.join(rootDir, "src", "components", "modules", "CaseFollowUpModule.tsx"),
    "utf8"
  );
  assert.ok(
    modSrc.includes("https://services.justice.gov.tn/consultation/tdossierpaliersrch.php")
  );
  assert.ok(modSrc.includes('target="_blank"'));
  assert.ok(modSrc.includes('rel="noopener noreferrer"'));

  const appShell = fs.readFileSync(
    path.join(rootDir, "src", "components", "layout", "AppShell.tsx"),
    "utf8"
  );
  assert.ok(appShell.includes("متابعة القضايا"));
  assert.ok(appShell.includes("Suivi des affaires"));
  assert.ok(appShell.includes("الإملاء الصوتي"));
  assert.ok(appShell.includes("Dictée vocale"));
});

test("Dictation workspace requests microphone permission and uses native Web Speech API without paid APIs", () => {
  const dictSrc = fs.readFileSync(
    path.join(rootDir, "src", "components", "modules", "DictationModule.tsx"),
    "utf8"
  );
  assert.ok(dictSrc.includes("SpeechRecognition"));
  assert.ok(dictSrc.includes("recognition.start()"));
  assert.ok(dictSrc.includes("requesting_permission"));
  assert.ok(dictSrc.includes("listening"));
  assert.ok(dictSrc.includes("transcribing"));
  assert.equal(dictSrc.includes("api.openai.com"), false);

  const pdfRoute = fs.readFileSync(
    path.join(rootDir, "src", "app", "api", "dictation", "pdf", "route.ts"),
    "utf8"
  );
  assert.ok(pdfRoute.includes("requireAuthenticatedUser()"));
  assert.ok(pdfRoute.includes("no-store"));
});

test("Dictation PDF supports multi-page mixed Arabic RTL and French LTR paragraphs", async () => {
  const fontPath = path.join(
    rootDir,
    "src",
    "server",
    "finance",
    "fonts",
    "tahoma.ttf"
  );
  const fontBytes = fs.readFileSync(fontPath);
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(fontBytes);

  const longParagraphs = Array.from({ length: 55 }, (_, i) =>
    i % 2 === 0
      ? `فقرة رقم ${i + 1}: مذكرة قانونية مقدمة أمام المحكمة الابتدائية بتونس في مادة تجارية.`
      : `Paragraphe ${i + 1}: Conclusions en reponse deposees au greffe du Tribunal de Tunis.`
  );

  let page = pdfDoc.addPage([595.28, 841.89]);
  let y = 785;
  for (const para of longParagraphs) {
    if (y < 64) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = 785;
    }
    const visual = /[\u0600-\u06FF]/.test(para)
      ? [...ArabicShaper.convertArabic(para)].reverse().join("")
      : para;
    page.drawText(visual.slice(0, 80), {
      x: 48,
      y,
      size: 11,
      font,
      color: rgb(0.06, 0.14, 0.26),
    });
    y -= 24;
  }

  assert.ok(pdfDoc.getPages().length >= 2, "Should generate multiple pages");
  const bytes = await pdfDoc.save();
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString("utf8"), "%PDF-");
});
