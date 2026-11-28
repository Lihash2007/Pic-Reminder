import * as chrono from "chrono-node";
import { PriorityLevel, RecurrenceRule } from "../types/reminder";

export interface ParsedReminderInput {
  title: string;
  triggerAt: Date;
  recurrence: RecurrenceRule;
  priority: PriorityLevel;
  detectedTimeText: string | null;
}

export function parseNaturalReminder(raw: string): ParsedReminderInput {
  const trimmed = raw.trim();
  const now = new Date();

  // Detect priority keywords
  let priority: PriorityLevel = "medium";
  if (/\b(urgent|asap|critical|immediately|!high)\b/i.test(trimmed)) {
    priority = "urgent";
  } else if (/\b(important|priority)\b/i.test(trimmed)) {
    priority = "high";
  } else if (/\b(later|low|whenever)\b/i.test(trimmed)) {
    priority = "low";
  }

  // Detect recurrence keywords
  let recurrence: RecurrenceRule = "none";
  if (/\b(every\s*day|daily)\b/i.test(trimmed)) {
    recurrence = "daily";
  } else if (/\b(every\s*weekday|weekdays)\b/i.test(trimmed)) {
    recurrence = "weekdays";
  } else if (/\b(every\s*week|weekly)\b/i.test(trimmed)) {
    recurrence = "weekly";
  } else if (/\b(every\s*month|monthly)\b/i.test(trimmed)) {
    recurrence = "monthly";
  }

  const results = chrono.parse(trimmed, now, { forwardDate: true });
  let triggerAt = new Date(now.getTime() + 15 * 60 * 1000); // default +15m
  let detectedTimeText: string | null = null;
  let title = trimmed;

  if (results.length > 0) {
    const first = results[0];
    triggerAt = first.start.date();
    detectedTimeText = first.text;
    // Strip the matched time phrase from title if there is other meaningful text
    const stripped = (
      trimmed.slice(0, first.index) +
      trimmed.slice(first.index + first.text.length)
    )
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,-]+|[\s,-]+$/g, "")
      .trim();
    if (stripped.length >= 2) {
      title = stripped;
    }
  }

  return {
    title: title || "Untitled Reminder",
    triggerAt,
    recurrence,
    priority,
    detectedTimeText,
  };
}

export function extractReminderFromOcrText(ocrText: string): ParsedReminderInput {
  const lines = ocrText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  if (lines.length === 0) {
    return {
      title: "",
      triggerAt: new Date(Date.now() + 15 * 60 * 1000),
      recurrence: "none",
      priority: "medium",
      detectedTimeText: null,
    };
  }

  const joined = lines.slice(0, 6).join(" ");
  const parsed = parseNaturalReminder(joined);
  // Pick the most concise meaningful line as the title if joined is too long
  const bestLine =
    lines.find((l) => l.length >= 4 && l.length <= 90) ?? lines[0];

  return {
    ...parsed,
    title: bestLine.slice(0, 120),
  };
}
