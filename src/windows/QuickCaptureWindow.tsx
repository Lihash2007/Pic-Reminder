import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import {
  Camera,
  Check,
  Clock,
  ImagePlus,
  Repeat,
  Sparkles,
  X,
} from "lucide-react";
import {
  BUILT_IN_PICTURES,
  resolvePictureSrc,
} from "../data/builtInPictures";
import { DEFAULT_ELEMENTS, loadSettings, saveReminder } from "../services/db";
import {
  extractReminderFromOcrText,
  parseNaturalReminder,
} from "../services/nlp";
import { triggerScreenScanFlow } from "../services/shortcuts";
import {
  HoverElementConfig,
  PriorityLevel,
  RecurrenceRule,
  Reminder,
} from "../types/reminder";

function toLocalDatetimeValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const QuickCaptureWindow: React.FC = () => {
  const [rawInput, setRawInput] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [triggerValue, setTriggerValue] = useState(() =>
    toLocalDatetimeValue(new Date(Date.now() + 15 * 60 * 1000))
  );
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [recurrence, setRecurrence] = useState<RecurrenceRule>("none");
  const [pictureId, setPictureId] = useState("mascot-spark");
  const [customPictureDataUrl, setCustomPictureDataUrl] = useState<
    string | undefined
  >(undefined);
  const [source, setSource] = useState<"manual" | "screen-scan">("manual");
  const [screenSnippet, setScreenSnippet] = useState<string | undefined>(
    undefined
  );
  const [ocrRawText, setOcrRawText] = useState<string | undefined>(undefined);
  const [detectedTimeText, setDetectedTimeText] = useState<string | null>(null);
  const [elements, setElements] = useState<HoverElementConfig>(DEFAULT_ELEMENTS);
  const [saving, setSaving] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSettings().then((s) => {
      setElements(s.defaultElements);
      setPictureId(s.defaultPictureId || "mascot-spark");
      setCustomPictureDataUrl(s.defaultCustomPictureDataUrl);
    });

    const unlistenOpen = listen("quick-capture-opened", () => {
      setSource("manual");
      setScreenSnippet(undefined);
      setOcrRawText(undefined);
      setRawInput("");
      setTitle("");
      setNotes("");
      setTimeout(() => inputRef.current?.focus(), 60);
    });

    const unlistenScan = listen<{ text: string; snippetDataUrl: string }>(
      "screen-scan-captured",
      (event) => {
        const { text, snippetDataUrl } = event.payload;
        const extracted = extractReminderFromOcrText(text);
        setSource("screen-scan");
        setScreenSnippet(snippetDataUrl);
        setOcrRawText(text);
        setTitle(extracted.title);
        setRawInput(extracted.title);
        setNotes(text.slice(0, 240));
        setTriggerValue(toLocalDatetimeValue(extracted.triggerAt));
        setPriority(extracted.priority);
        setRecurrence(extracted.recurrence);
        setDetectedTimeText(extracted.detectedTimeText);
        setTimeout(() => inputRef.current?.focus(), 80);
      }
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        invoke("hide_window", { label: "quick-capture" });
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      unlistenOpen.then((fn) => fn());
      unlistenScan.then((fn) => fn());
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleRawChange = (val: string) => {
    setRawInput(val);
    if (source === "manual") {
      const parsed = parseNaturalReminder(val);
      setTitle(parsed.title);
      setTriggerValue(toLocalDatetimeValue(parsed.triggerAt));
      setPriority(parsed.priority);
      setRecurrence(parsed.recurrence);
      setDetectedTimeText(parsed.detectedTimeText);
    } else {
      setTitle(val);
    }
  };

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCustomPictureDataUrl(reader.result);
        setPictureId("custom");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const finalTitle = (title || rawInput).trim();
    if (!finalTitle || saving) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const reminder: Reminder = {
        id: crypto.randomUUID(),
        title: finalTitle,
        notes: notes.trim(),
        triggerAt: new Date(triggerValue).toISOString(),
        recurrence,
        priority,
        status: "pending",
        pictureId,
        customPictureDataUrl,
        source,
        screenSnippet,
        elements,
        createdAt: now,
        updatedAt: now,
      };
      await saveReminder(reminder);
      await emit("reminders-updated");
      await invoke("hide_window", { label: "quick-capture" });
    } finally {
      setSaving(false);
    }
  };

  const handleScanNow = async () => {
    await invoke("hide_window", { label: "quick-capture" });
    const settings = await loadSettings();
    await triggerScreenScanFlow(settings.scanMode);
  };

  return (
    <div className="h-full w-full p-3 flex items-center justify-center">
      <form
        onSubmit={handleSave}
        className="w-full h-full rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl text-slate-100 flex flex-col overflow-hidden animate-float-in"
      >
        {/* Header */}
        <div
          data-tauri-drag-region
          className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-slate-800/60"
        >
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-indigo-300">
            <Sparkles className="w-3.5 h-3.5" />
            {source === "screen-scan"
              ? "Confirm Scanned Reminder"
              : "Quick Reminder Capture"}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleScanNow}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 text-indigo-200 text-xs font-medium transition cursor-pointer"
              title="Scan Screen"
            >
              <Camera className="w-3.5 h-3.5" />
              Scan Screen
            </button>
            <button
              type="button"
              onClick={() => invoke("hide_window", { label: "quick-capture" })}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 p-4 space-y-3 overflow-y-auto">
          {source === "screen-scan" && screenSnippet && (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/80 border border-indigo-400/25">
              <img
                src={screenSnippet}
                alt="Screen snippet"
                className="w-20 h-14 object-cover rounded-lg border border-white/10 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-indigo-300">
                  Screen Scan Captured — Please Confirm
                </div>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {ocrRawText || "No text detected; enter reminder title below."}
                </p>
              </div>
            </div>
          )}

          {/* Main Natural Language / Title Input */}
          <div>
            <input
              ref={inputRef}
              type="text"
              value={rawInput}
              onChange={(e) => handleRawChange(e.target.value)}
              placeholder='Type e.g. "Submit report tomorrow at 4pm" or edit scanned title...'
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/90 border border-white/10 focus:border-indigo-400 focus:outline-none text-sm text-white placeholder:text-slate-400"
              autoFocus
            />
            {detectedTimeText && source === "manual" && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-300">
                <Clock className="w-3 h-3" />
                Detected time: <span className="font-semibold">{detectedTimeText}</span>
              </div>
            )}
          </div>

          {/* Date/Time + Priority + Recurrence */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Trigger Time
              </label>
              <input
                type="datetime-local"
                value={triggerValue}
                onChange={(e) => setTriggerValue(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-indigo-400"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                <Repeat className="w-3 h-3" /> Repeat
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceRule)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-indigo-400"
              >
                <option value="none">Once</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          {/* Hover Picture Picker */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] text-slate-400">
                Hover Alert Picture (Built-in & Custom)
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 text-[11px] text-indigo-300 hover:text-indigo-200 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Upload Picture
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCustomUpload}
                className="hidden"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {BUILT_IN_PICTURES.map((pic) => {
                const selected =
                  pictureId === pic.id && !customPictureDataUrl;
                return (
                  <button
                    key={pic.id}
                    type="button"
                    onClick={() => {
                      setPictureId(pic.id);
                      setCustomPictureDataUrl(undefined);
                    }}
                    className={`shrink-0 p-1 rounded-xl border transition cursor-pointer ${
                      selected
                        ? "border-indigo-400 bg-indigo-500/20"
                        : "border-white/10 bg-slate-800/60 hover:border-white/25"
                    }`}
                    title={pic.name}
                  >
                    <img
                      src={pic.svgDataUrl}
                      alt={pic.name}
                      className="w-9 h-9 rounded-lg"
                    />
                  </button>
                );
              })}
              {customPictureDataUrl && (
                <div className="shrink-0 p-1 rounded-xl border border-indigo-400 bg-indigo-500/20">
                  <img
                    src={resolvePictureSrc(pictureId, customPictureDataUrl)}
                    alt="Custom"
                    className="w-9 h-9 rounded-lg object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-white/10 bg-slate-800/40 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Press <kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200">Enter</kbd> to save ·{" "}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200">Esc</kbd> to cancel
          </span>
          <button
            type="submit"
            disabled={!(title || rawInput).trim() || saving}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            {source === "screen-scan" ? "Confirm Reminder" : "Save Reminder"}
          </button>
        </div>
      </form>
    </div>
  );
};
