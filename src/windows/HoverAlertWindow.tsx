import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { AlarmClock, Check, Clock, Flame, X } from "lucide-react";
import { resolvePictureSrc } from "../data/builtInPictures";
import { ISLAND_THEMES } from "../data/islandThemes";
import { saveReminder } from "../services/db";
import { playAlertChime } from "../services/sound";
import { ProSettings, Reminder } from "../types/reminder";

interface HoverPayload {
  reminder: Reminder;
  settings: ProSettings;
}

type IslandPhase = "pill" | "expanded" | "snoozed";

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-500/30 text-slate-200",
  medium: "bg-indigo-500/30 text-indigo-200",
  high: "bg-amber-500/35 text-amber-200",
  urgent: "bg-rose-500/45 text-rose-100 animate-pulse",
};

function nextRecurrenceDate(iso: string, rule: Reminder["recurrence"]): string {
  const d = new Date(iso);
  if (rule === "daily") {
    d.setDate(d.getDate() + 1);
  } else if (rule === "weekdays") {
    d.setDate(d.getDate() + 1);
    while (d.getDay() === 0 || d.getDay() === 6) {
      d.setDate(d.getDate() + 1);
    }
  } else if (rule === "weekly") {
    d.setDate(d.getDate() + 7);
  } else if (rule === "monthly") {
    d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString();
}

export const HoverAlertWindow: React.FC = () => {
  const [payload, setPayload] = useState<HoverPayload | null>(null);
  const [phase, setPhase] = useState<IslandPhase>("expanded");
  const [smallExpanded, setSmallExpanded] = useState(false);
  const [snoozeLabel, setSnoozeLabel] = useState("");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [ringProgress, setRingProgress] = useState(100);

  useEffect(() => {
    let morphTimer: ReturnType<typeof setTimeout> | null = null;
    const unlisten = listen<HoverPayload>("trigger-hover-alert", (event) => {
      setPayload(event.payload);
      setSmallExpanded(false);
      setPhase("pill");
      setRingProgress(100);
      if (event.payload.settings.soundEnabled) {
        playAlertChime();
      }
      morphTimer = setTimeout(() => {
        setPhase("expanded");
      }, 220);
    });

    const unlistenSettings = listen<ProSettings>("settings-updated", (e) => {
      if (!e.payload) return;
      setPayload((prev) =>
        prev
          ? {
              settings: e.payload,
              reminder: {
                ...prev.reminder,
                elements: e.payload.defaultElements,
              },
            }
          : prev
      );
    });

    const ringTimer = setInterval(() => {
      setRingProgress((p) => (p <= 8 ? 100 : p - 4));
    }, 600);

    return () => {
      unlisten.then((fn) => fn());
      unlistenSettings.then((fn) => fn());
      if (morphTimer) clearTimeout(morphTimer);
      clearInterval(ringTimer);
    };
  }, []);

  if (!payload) {
    return <div className="h-full w-full" />;
  }

  const { reminder, settings } = payload;
  const el = reminder.elements;
  const mode = el.hoverStyleMode ?? "all-in-one";
  const accent = el.accentColor || "#6366f1";
  const effectiveAccent = reminder.priority === "urgent" ? "#f43f5e" : accent;
  const theme = ISLAND_THEMES[el.islandTheme ?? "obsidian-island"];
  const picSrc = resolvePictureSrc(
    reminder.pictureId,
    reminder.customPictureDataUrl
  );

  const showPeek = mode === "all-in-one" || mode === "spatial-3d";
  const showCinemaStrip = mode === "all-in-one" || mode === "cinema-strip";

  const radiusClass =
    el.pillRadius === "sharp"
      ? "rounded-2xl"
      : el.pillRadius === "rounded"
      ? "rounded-[28px]"
      : "rounded-[34px]";

  const hangAnim =
    reminder.priority === "urgent"
      ? "animate-pendulum-urgent"
      : "animate-pendulum-hang";

  const pictureAnim =
    el.motionStyle === "3d-float" || el.motionStyle === "3d-tilt"
      ? "animate-float-3d"
      : el.motionStyle === "pulse-pop"
      ? "animate-high-bob"
      : "";

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!el.enable3dDepth) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 10, ry: x * 12 });
  };

  const handleComplete = async () => {
    if (reminder.recurrence !== "none") {
      await saveReminder({
        ...reminder,
        status: "pending",
        triggerAt: nextRecurrenceDate(reminder.triggerAt, reminder.recurrence),
        updatedAt: new Date().toISOString(),
      });
    } else {
      await saveReminder({
        ...reminder,
        status: "completed",
        updatedAt: new Date().toISOString(),
      });
    }
    await emit("reminders-updated");
    await invoke("hide_window", { label: "hover-alert" });
  };

  const handleSnooze = async (minutes: number) => {
    setSnoozeLabel(`+${minutes >= 60 ? "1h" : `${minutes}m`}`);
    setPhase("snoozed");
    const next = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    await saveReminder({
      ...reminder,
      status: "snoozed",
      triggerAt: next,
      updatedAt: new Date().toISOString(),
    });
    await emit("reminders-updated");
    setTimeout(async () => {
      await invoke("hide_window", { label: "hover-alert" });
    }, 800);
  };

  const handleDismiss = async () => {
    await saveReminder({
      ...reminder,
      status: "completed",
      updatedAt: new Date().toISOString(),
    });
    await emit("reminders-updated");
    await invoke("hide_window", { label: "hover-alert" });
  };

  // #1 Liquid Morph Pill Phase (Entry & Snooze Collapse)
  if (phase === "pill" || phase === "snoozed") {
    return (
      <div className="h-full w-full flex items-start justify-center pt-3 overflow-hidden">
        <div
          className="px-4 py-2 rounded-full bg-[#050507]/95 border border-white/20 text-white flex items-center gap-2.5 shadow-2xl transition-all duration-300"
          style={{ boxShadow: `0 12px 35px -6px ${effectiveAccent}66` }}
        >
          <span
            className="w-2 h-2 rounded-full animate-ping"
            style={{ backgroundColor: effectiveAccent }}
          />
          <img
            src={picSrc}
            alt=""
            className="w-6 h-6 rounded-full object-cover border border-white/20"
          />
          <span className="text-xs font-semibold tracking-wide">
            {phase === "snoozed"
              ? `Snoozed ${snoozeLabel}`
              : reminder.title.slice(0, 24)}
          </span>
        </div>
      </div>
    );
  }

  // Small Touch Island Mode (Compact pill -> tap/touch to ask OK or Remind in 5m/15m/1h)
  if (settings.hoverSizeMode === "small-island") {
    return (
      <div
        className="h-full w-full flex flex-col items-center justify-start pt-2.5 px-3 overflow-hidden animate-island-morph"
        style={{ opacity: settings.hoverOpacity ?? 0.97 }}
      >
        {!smallExpanded ? (
          <button
            onClick={() => setSmallExpanded(true)}
            className={`group px-3.5 py-2 rounded-full ${theme.containerClass} ${theme.innerBorder} border ${theme.textPrimary} flex items-center gap-2.5 shadow-2xl cursor-pointer transition-all duration-200 hover:scale-[1.03]`}
            style={{
              boxShadow: `0 12px 30px -6px ${effectiveAccent}66`,
            }}
            title="Tap to respond (OK or Snooze)"
          >
            <span
              className="w-2 h-2 rounded-full animate-pulse shrink-0"
              style={{ backgroundColor: effectiveAccent }}
            />
            <img
              src={picSrc}
              alt=""
              className="w-7 h-7 rounded-full object-cover border border-white/20 animate-float-3d shrink-0"
            />
            <span className="text-xs font-semibold truncate max-w-[190px]">
              {reminder.title}
            </span>
            <span className="text-[10px] opacity-60 pl-1">Tap</span>
          </button>
        ) : (
          <div
            className={`w-full max-w-[340px] rounded-[26px] ${theme.containerClass} ${theme.innerBorder} border ${theme.textPrimary} px-3.5 py-2.5 shadow-2xl flex flex-col gap-2 animate-island-morph`}
            style={{
              boxShadow: `0 16px 36px -8px ${effectiveAccent}66`,
            }}
          >
            <div className="flex items-center gap-2.5">
              <img
                src={picSrc}
                alt=""
                className="w-8 h-8 rounded-xl object-cover border border-white/15 animate-float-3d shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">
                  {reminder.title}
                </div>
                <div className={`text-[10px] ${theme.textSecondary}`}>
                  Remind again or mark OK?
                </div>
              </div>
              <button
                onClick={() => setSmallExpanded(false)}
                className={`p-1 rounded-full hover:bg-white/15 ${theme.textSecondary} cursor-pointer`}
                title="Collapse"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10">
              <div className="flex items-center gap-1">
                {[5, 15, 60].map((m) => (
                  <button
                    key={m}
                    onClick={() => handleSnooze(m)}
                    className={`px-2.5 py-1 rounded-full ${theme.pillBg} hover:opacity-80 text-[11px] font-medium cursor-pointer`}
                  >
                    {m >= 60 ? "1 hr" : `${m} min`}
                  </button>
                ))}
              </div>
              <button
                onClick={handleComplete}
                className="flex items-center gap-1 px-3.5 py-1 rounded-full text-xs font-semibold text-white cursor-pointer hover:brightness-110"
                style={{ backgroundColor: effectiveAccent }}
              >
                <Check className="w-3 h-3" />
                OK
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SVG Radial Countdown Ring math
  const ringRadius = 26;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (ringProgress / 100) * ringCirc;

  return (
    <div
      className="h-full w-full p-2.5 flex flex-col items-center justify-start overflow-hidden animate-island-morph"
      style={{ opacity: settings.hoverOpacity ?? 0.97 }}
    >
      {/* Main Spatial Dynamic Island Card (Compact, no empty gap) */}
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        className={`relative w-full ${radiusClass} ${theme.containerClass} ${theme.innerBorder} border ${theme.textPrimary} px-3.5 py-3 flex flex-col gap-2.5 overflow-hidden transition-all duration-300 ${hangAnim}`}
        style={{
          boxShadow:
            reminder.priority === "urgent"
              ? `0 18px 46px -8px rgba(244,63,94,0.55), 0 0 0 1px rgba(244,63,94,0.45)`
              : `0 18px 44px -10px ${effectiveAccent}55`,
        }}
      >
        {/* VisionOS Specular Rim Sheen */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <div className="animate-sheen absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        </div>

        {/* #4 Screen-Edge Peek Companion Badge */}
        {showPeek && (
          <div className="absolute top-2.5 right-10 z-20 flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 animate-peek-down">
            <img
              src={picSrc}
              alt=""
              className="w-3.5 h-3.5 rounded-full object-cover"
            />
            <span className="text-[9px] font-semibold tracking-wider uppercase opacity-85">
              Live
            </span>
          </div>
        )}

        {/* Main Row: #2 Spatial 3D Pop-Out Picture + Radial Ring + Elements */}
        <div className="relative z-10 flex items-center gap-4">
          {el.showPicture && (
            <div className={`relative shrink-0 ${pictureAnim}`}>
              {/* Radial Countdown SVG Ring */}
              {el.showCountdownRing && (
                <svg
                  width="60"
                  height="60"
                  viewBox="0 0 60 60"
                  className="absolute -inset-1.5 -rotate-90 pointer-events-none"
                >
                  <circle
                    cx="30"
                    cy="30"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={ringRadius}
                    fill="none"
                    stroke={effectiveAccent}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    style={{ transition: "stroke-dashoffset 0.5s linear" }}
                  />
                </svg>
              )}

              <div
                className="relative rounded-2xl p-0.5 shadow-xl"
                style={{
                  transform: el.enable3dDepth
                    ? `perspective(600px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                    : undefined,
                  transition: "transform 160ms ease-out",
                  background: `linear-gradient(135deg, ${effectiveAccent}, rgba(255,255,255,0.2))`,
                  boxShadow: el.enable3dDepth
                    ? `0 10px 20px -4px rgba(0,0,0,0.7), 0 0 16px ${effectiveAccent}44`
                    : undefined,
                }}
              >
                <img
                  src={picSrc}
                  alt="Reminder 3D visual"
                  className="w-12 h-12 rounded-[14px] object-cover bg-black/40"
                />
              </div>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {el.showTimeBadge && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${theme.pillBg}`}
                  >
                    <Clock className="w-3 h-3" />
                    {new Date(reminder.triggerAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {/* #5 Animated Audio Wave Bars */}
                    {showCinemaStrip && (
                      <span className="inline-flex items-end gap-0.5 h-2.5 ml-0.5">
                        {[0, 0.2, 0.4, 0.15].map((delay, i) => (
                          <span
                            key={i}
                            className="w-0.5 h-full rounded-full animate-wave-bar"
                            style={{
                              backgroundColor: effectiveAccent,
                              animationDelay: `${delay}s`,
                            }}
                          />
                        ))}
                      </span>
                    )}
                  </span>
                )}
                {el.showPriorityTag && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      PRIORITY_COLORS[reminder.priority] ??
                      PRIORITY_COLORS.medium
                    }`}
                  >
                    {reminder.priority === "urgent" && (
                      <Flame className="w-3 h-3" />
                    )}
                    {reminder.priority}
                  </span>
                )}
              </div>
              <button
                onClick={handleDismiss}
                className={`p-1 rounded-full hover:bg-white/15 ${theme.textSecondary} transition cursor-pointer`}
                title="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h3 className="mt-1.5 text-[15px] font-semibold leading-snug line-clamp-2">
              {reminder.title}
            </h3>

            {el.showNotes && reminder.notes && (
              <p className={`mt-0.5 text-xs ${theme.textSecondary} line-clamp-2`}>
                {reminder.notes}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="relative z-10 flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          {el.showQuickSnooze ? (
            <div className="flex items-center gap-1.5">
              <AlarmClock className={`w-3.5 h-3.5 ${theme.textSecondary}`} />
              {[5, 15, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => handleSnooze(m)}
                  className={`px-2.5 py-1 rounded-full ${theme.pillBg} hover:opacity-80 text-[11px] font-medium transition cursor-pointer`}
                >
                  +{m >= 60 ? "1h" : `${m}m`}
                </button>
              ))}
            </div>
          ) : (
            <div />
          )}

          <button
            onClick={handleComplete}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-white transition cursor-pointer shadow-lg hover:brightness-110"
            style={{ backgroundColor: effectiveAccent }}
          >
            <Check className="w-3.5 h-3.5" />
            Done
          </button>
        </div>

        {/* #5 Ambient Cinema Progress Strip along bottom edge */}
        {showCinemaStrip && (
          <div className="absolute bottom-0 inset-x-0 h-0.5 bg-white/10">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${ringProgress}%`,
                backgroundColor: effectiveAccent,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
