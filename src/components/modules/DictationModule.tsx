"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import { getExtraFeaturesLabels } from "@/i18n/extra-features-labels";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import type { ClientRow } from "@/server/clients/queries";
import type { CaseRow } from "@/server/cases/queries";
import { saveDictationNoteAction } from "@/server/dictation/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

type DictationStatus =
  | "ready"
  | "requesting_permission"
  | "listening"
  | "transcribing"
  | "stopped"
  | "error";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const initialSaveState: ActionResult = { status: "idle" };

const emptySubscribe = () => () => {};

function getSpeechSupportSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return Boolean(win.SpeechRecognition ?? win.webkitSpeechRecognition);
}

export function DictationWorkspace({
  locale,
  clients,
  cases,
}: {
  locale: Locale;
  clients: ClientRow[];
  cases: CaseRow[];
}) {
  const t = getExtraFeaturesLabels(locale).dictation;
  const t3 = getPhase3Labels(locale);

  const [speechLang, setSpeechLang] = useState<"ar" | "fr">(locale);
  const [docTitle, setDocTitle] = useState<string>(t.docTitleDefault);
  const [editorText, setEditorText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [status, setStatus] = useState<DictationStatus>("ready");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const speechSupported = useSyncExternalStore(
    emptySubscribe,
    getSpeechSupportSnapshot,
    () => true
  );
  const [copied, setCopied] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const [saveState, saveAction, savePending] = useActionState(
    saveDictationNoteAction,
    initialSaveState
  );

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      recognitionRef.current?.stop();
    };
  }, []);

  function startDictation() {
    setErrorMsg(null);
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecognitionCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setStatus("error");
      setErrorMsg(t.unsupportedBanner);
      return;
    }

    setStatus("requesting_permission");

    const recognition = new RecognitionCtor();
    recognition.lang = speechLang === "fr" ? "fr-FR" : "ar-TN";
    recognition.continuous = true;
    recognition.interimResults = true;
    shouldKeepListeningRef.current = true;

    recognition.onstart = () => {
      setStatus("listening");
    };

    recognition.onresult = (event) => {
      setStatus("transcribing");
      let interim = "";
      let finalChunk = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? "";
        if (res.isFinal) {
          finalChunk += `${transcript.trim()} `;
        } else {
          interim += transcript;
        }
      }

      setInterimText(interim.trim());

      if (finalChunk.trim()) {
        setEditorText((prev) => {
          const base = prev.trimEnd();
          return base ? `${base}\n${finalChunk.trim()}` : finalChunk.trim();
        });
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        shouldKeepListeningRef.current = false;
        setStatus("error");
        setErrorMsg(t.permissionDenied);
      } else if (event.error === "network") {
        shouldKeepListeningRef.current = false;
        setStatus("error");
        setErrorMsg(
          locale === "fr"
            ? "Le service de reconnaissance vocale du navigateur est bloqué ou hors ligne. Ouvrez l'application dans Google Chrome ou Microsoft Edge."
            : "خدمة التعرف الصوتي في هذا المتصفح محجوبة أو غير متصلة. يُرجى فتح الصفحة في متصفح Google Chrome أو Microsoft Edge."
        );
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        shouldKeepListeningRef.current = false;
        setStatus("error");
        setErrorMsg(`${t.states.error}: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setInterimText("");
      if (shouldKeepListeningRef.current) {
        try {
          recognition.start();
        } catch {
          shouldKeepListeningRef.current = false;
          setStatus("stopped");
        }
      } else {
        setStatus((prev) => (prev === "error" ? "error" : "stopped"));
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      shouldKeepListeningRef.current = false;
      setStatus("error");
      setErrorMsg(t.permissionDenied);
    }
  }

  function stopDictation() {
    shouldKeepListeningRef.current = false;
    recognitionRef.current?.stop();
    setInterimText("");
    setStatus("stopped");
  }

  function handleClear() {
    if (!editorText.trim()) return;
    if (window.confirm(t.clearConfirm)) {
      setEditorText("");
      setInterimText("");
    }
  }

  async function handleExportPdf() {
    if (!editorText.trim() || pdfLoading) return;
    setPdfLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/dictation/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: docTitle.trim() || t.docTitleDefault,
          content: editorText,
          locale: speechLang,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(err.error || "PDF export failed.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lexoffice-dictation-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg("Failed to export PDF.");
    } finally {
      setPdfLoading(false);
    }
  }

  const isActiveRecording = status === "listening" || status === "transcribing";

  return (
    <div className="space-y-6">
      {!speechSupported && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          {t.unsupportedBanner}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          {errorMsg}
        </div>
      )}

      <Card>
        <CardContent className="space-y-5">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {!isActiveRecording ? (
                <Button
                  type="button"
                  onClick={() => void startDictation()}
                  disabled={!speechSupported || status === "requesting_permission"}
                >
                  ● {t.startBtn}
                </Button>
              ) : (
                <Button type="button" variant="secondary" onClick={stopDictation}>
                  ■ {t.stopBtn}
                </Button>
              )}

              <Badge variant={isActiveRecording ? "navy" : "outline"}>
                {t.states[status]}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-foreground-muted">
                {t.langLabel}:
              </span>
              <div className="inline-flex rounded-lg border border-border bg-surface-muted p-0.5 text-xs">
                <button
                  type="button"
                  disabled={isActiveRecording}
                  onClick={() => setSpeechLang("ar")}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    speechLang === "ar"
                      ? "bg-navy-900 text-white"
                      : "text-foreground-muted"
                  }`}
                >
                  {t.langAr}
                </button>
                <button
                  type="button"
                  disabled={isActiveRecording}
                  onClick={() => setSpeechLang("fr")}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    speechLang === "fr"
                      ? "bg-navy-900 text-white"
                      : "text-foreground-muted"
                  }`}
                >
                  {t.langFr}
                </button>
              </div>
            </div>
          </div>

          {/* Live Interim Transcription */}
          {interimText && (
            <div
              dir={speechLang === "ar" ? "rtl" : "ltr"}
              className="rounded-lg border border-navy-100 bg-navy-50 p-3 text-xs text-navy-900"
            >
              <span className="font-semibold">{t.liveTranscriptLabel}: </span>
              <span>{interimText}</span>
            </div>
          )}

          {/* Title & Editable Textarea */}
          <Input
            id="dictationTitle"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            label={t.docTitleLabel}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="dictationEditor"
              className="block text-sm font-medium text-foreground"
            >
              {t.editorLabel}
            </label>
            <textarea
              id="dictationEditor"
              dir={speechLang === "ar" ? "rtl" : "ltr"}
              lang={speechLang}
              rows={12}
              value={editorText}
              onChange={(e) => setEditorText(e.target.value)}
              placeholder={t.editorPlaceholder}
              className="w-full p-4 rounded-xl border border-border bg-surface text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!editorText.trim()}
                onClick={() => {
                  void navigator.clipboard?.writeText(editorText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? t.copied : t.copyBtn}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!editorText.trim()}
                onClick={handleClear}
              >
                {t.clearBtn}
              </Button>
            </div>

            <Button
              type="button"
              disabled={!editorText.trim() || pdfLoading}
              onClick={() => void handleExportPdf()}
            >
              {pdfLoading ? t.exportingPdf : t.exportPdfBtn}
            </Button>
          </div>

          <p className="text-[11px] text-foreground-muted">{t.privacyNote}</p>
        </CardContent>
      </Card>

      {/* Private Save to Notes */}
      <Card>
        <CardContent>
          <form action={saveAction} className="space-y-4">
            <ActionFeedback state={saveState} />
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="title" value={docTitle} />
            <input type="hidden" name="content" value={editorText} />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium">{t3.cases.client}</label>
                <select
                  name="clientId"
                  defaultValue=""
                  className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-xs"
                >
                  <option value="">—</option>
                  {clients.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium">{t3.cases.title}</label>
                <select
                  name="caseId"
                  defaultValue=""
                  className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-xs"
                >
                  <option value="">—</option>
                  {cases.map((cs) => (
                    <option key={cs.id} value={cs.id}>
                      {cs.reference}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="submit"
                variant="secondary"
                disabled={savePending || !editorText.trim()}
              >
                {t.saveBtn}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
