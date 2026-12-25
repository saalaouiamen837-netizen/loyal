export interface DictationSegment {
  text: string;
  bold: boolean;
}

export interface DictationDocumentState {
  lines: DictationSegment[][];
  isBoldActive: boolean;
}

export type VoiceShortcutCommand = "R" | "I" | "M";

export function createEmptyDictationState(): DictationDocumentState {
  return {
    lines: [[]],
    isBoldActive: false,
  };
}

/**
 * Matches only standalone spoken command tokens for R, I, M.
 * Words containing r/i/m (e.g. "droit", "article", "mari", "قرار", "محكمة") never match.
 */
export function detectVoiceShortcut(rawToken: string): VoiceShortcutCommand | null {
  const cleaned = rawToken.trim();
  if (!cleaned) return null;

  // Strip only non-letter/non-digit wrapper punctuation if the speech engine attached any
  // while rejecting tokens that have internal punctuation or extra letters.
  const lower = cleaned.toLowerCase();

  if (lower === "r" || lower === "آر" || lower === "أر") {
    return "R";
  }
  if (lower === "i" || lower === "آي") {
    return "I";
  }
  if (lower === "m" || lower === "إم") {
    return "M";
  }

  return null;
}

function appendWordToCurrentLine(
  state: DictationDocumentState,
  word: string
): void {
  if (state.lines.length === 0) {
    state.lines.push([]);
  }
  const currentLine = state.lines[state.lines.length - 1];
  const lastSeg = currentLine[currentLine.length - 1];

  if (!lastSeg) {
    currentLine.push({ text: word, bold: state.isBoldActive });
    return;
  }

  if (lastSeg.bold === state.isBoldActive) {
    lastSeg.text = `${lastSeg.text} ${word}`;
  } else {
    currentLine.push({ text: ` ${word}`, bold: state.isBoldActive });
  }
}

function appendPeriodToCurrentLine(state: DictationDocumentState): void {
  if (state.lines.length === 0) {
    state.lines.push([]);
  }
  const currentLine = state.lines[state.lines.length - 1];
  const lastSeg = currentLine[currentLine.length - 1];

  if (!lastSeg) {
    currentLine.push({ text: ".", bold: state.isBoldActive });
    return;
  }

  const trimmed = lastSeg.text.replace(/\s+$/, "");
  if (!trimmed.endsWith(".")) {
    lastSeg.text = `${trimmed}.`;
  } else {
    lastSeg.text = trimmed;
  }
}

function startNewLine(state: DictationDocumentState, bold: boolean): void {
  if (state.lines.length === 0) {
    state.lines.push([]);
  }
  state.lines.push([]);
  state.isBoldActive = bold;
}

/**
 * Processes a finalized voice transcript chunk without:
 * - adding automatic line breaks during normal speech
 * - adding automatic punctuation
 * - translating or rephrasing words
 */
export function processDictationTranscript(
  prevState: DictationDocumentState,
  rawTranscript: string
): DictationDocumentState {
  const next: DictationDocumentState = {
    lines: prevState.lines.map((line) => line.map((seg) => ({ ...seg }))),
    isBoldActive: prevState.isBoldActive,
  };

  const tokens = rawTranscript.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return next;
  }

  for (const token of tokens) {
    const cmd = detectVoiceShortcut(token);
    if (cmd === "R") {
      appendPeriodToCurrentLine(next);
    } else if (cmd === "I") {
      startNewLine(next, false);
    } else if (cmd === "M") {
      startNewLine(next, true);
    } else {
      appendWordToCurrentLine(next, token);
    }
  }

  return next;
}

export function serializeToPlainText(state: DictationDocumentState): string {
  return state.lines
    .map((line) => line.map((seg) => seg.text).join(""))
    .join("\n");
}

export function serializeToMarkdown(state: DictationDocumentState): string {
  return state.lines
    .map((line) =>
      line
        .map((seg) => (seg.bold && seg.text.trim() ? `**${seg.text}**` : seg.text))
        .join("")
    )
    .join("\n");
}

export function parseMarkdownToState(
  markdown: string,
  isBoldActive = false
): DictationDocumentState {
  if (!markdown) {
    return { lines: [[]], isBoldActive };
  }

  const rawLines = markdown.split(/\r?\n/);
  const lines: DictationSegment[][] = rawLines.map((rawLine) => {
    if (!rawLine) return [];
    const segs: DictationSegment[] = [];
    const regex = /\*\*(.+?)\*\*/g;
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(rawLine)) !== null) {
      if (match.index > lastIdx) {
        segs.push({ text: rawLine.slice(lastIdx, match.index), bold: false });
      }
      segs.push({ text: match[1], bold: true });
      lastIdx = regex.lastIndex;
    }
    if (lastIdx < rawLine.length) {
      segs.push({ text: rawLine.slice(lastIdx), bold: false });
    }
    return segs;
  });

  return { lines, isBoldActive };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function serializeToEditorHtml(state: DictationDocumentState): string {
  if (
    state.lines.length === 0 ||
    (state.lines.length === 1 && state.lines[0].length === 0)
  ) {
    return "";
  }

  return state.lines
    .map((line) => {
      if (line.length === 0) {
        return "<div><br></div>";
      }
      const inner = line
        .map((seg) =>
          seg.bold
            ? `<strong class="font-bold text-black">${escapeHtml(seg.text)}</strong>`
            : `<span>${escapeHtml(seg.text)}</span>`
        )
        .join("");
      return `<div>${inner}</div>`;
    })
    .join("");
}
