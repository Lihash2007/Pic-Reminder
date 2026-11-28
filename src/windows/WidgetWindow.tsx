import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  Palette,
  Pin,
  Plus,
  Settings2,
} from "lucide-react";
import { SmartCalendar, toDateKey } from "../components/SmartCalendar";
import { resolvePictureSrc } from "../data/builtInPictures";
import { ISLAND_THEMES } from "../data/islandThemes";
import { WALLPAPER_PRESETS } from "../data/wallpapers";
import {
  loadReminders,
  loadSettings,
  saveReminder,
  saveSettings,
} from "../services/db";
import { loadWallpaperBlobUrl } from "../services/mediaStore";
import {
  openQuickCaptureWindow,
  triggerScreenScanFlow,
} from "../services/shortcuts";
import { ProSettings, Reminder } from "../types/reminder";

function formatRelative(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  const mins = Math.round(diffMs / 60000);
  if (mins < 0) return `${Math.abs(mins)}m overdue`;
  if (mins === 0) return "Now";
  if (mins < 60) return `in ${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `in ${hrs}h`;
  return new Date(iso).toLocaleDateString();
}

export const WidgetWindow: React.FC = () => {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [settings, setSettings] = useState<ProSettings | null>(null);
  const [blobMediaUrl, setBlobMediaUrl] = useState<string | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const refresh = async () => {
    const [all, s] = await Promise.all([loadReminders(), loadSettings()]);
    setReminders(all.filter((r) => r.status !== "completed"));
    setSettings(s);
    if (s.widgetWallpaper?.customMediaUrl === "idb:widget-wallpaper") {
      const url = await loadWallpaperBlobUrl("widget-wallpaper");
      setBlobMediaUrl(url);
    } else {
      setBlobMediaUrl(s.widgetWallpaper?.customMediaUrl ?? null);
    }
    await invoke("set_widget_fixed_mode", {
      fixed: s.widgetFixedToDesktop,
    });
  };

  useEffect(() => {
    refresh();
    const unlisten = listen("reminders-updated", refresh);
    const unlistenSettings = listen("settings-updated", refresh);
    const timer = setInterval(() => setTick((t) => t + 1), 30000);
    return () => {
      unlisten.then((fn) => fn());
      unlistenSettings.then((fn) => fn());
      clearInterval(timer);
    };
  }, []);

  const handleComplete = async (r: Reminder) => {
    await saveReminder({
      ...r,
      status: "completed",
      updatedAt: new Date().toISOString(),
    });
    await emit("reminders-updated");
    refresh();
  };

  const toggleFixedHomeScreen = async () => {
    if (!settings) return;
    const nextFixed = !settings.widgetFixedToDesktop;
    const updated = { ...settings, widgetFixedToDesktop: nextFixed };
    setSettings(updated);
    await saveSettings(updated);
    await invoke("set_widget_fixed_mode", { fixed: nextFixed });
    await emit("settings-updated");
  };

  const openSettings = async (targetTab?: "studio" | "advanced") => {
    await invoke("show_window", { label: "main" });
    if (targetTab) {
      await emit("navigate-dashboard-tab", targetTab);
    }
  };

  const theme =
    ISLAND_THEMES[settings?.defaultElements.islandTheme ?? "obsidian-island"];
  const isFixed = settings?.widgetFixedToDesktop ?? false;
  const wp = settings?.widgetWallpaper;
  const preset =
    WALLPAPER_PRESETS.find((p) => p.id === wp?.presetId) ??
    WALLPAPER_PRESETS[0];

  const wpEffectClass =
    wp?.effect === "ken-burns"
      ? "animate-ken-burns"
      : wp?.effect === "aurora-mesh"
      ? "animate-aurora-shift"
      : wp?.effect === "ambient-pulse"
      ? "animate-pulse"
      : "";

  const visibleReminders = selectedDate
    ? reminders.filter((r) => toDateKey(new Date(r.triggerAt)) === selectedDate)
    : reminders;

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        openSettings("studio");
      }}
      className="relative h-full w-full rounded-[28px] overflow-hidden border border-white/15 text-white flex flex-col"
    >
      {/* Wallpaper / Video Wallpaper Layer */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {wp?.type === "video" && blobMediaUrl ? (
          <video
            key={blobMediaUrl}
            src={blobMediaUrl}
            autoPlay
            loop
            muted
            playsInline
            className={`w-full h-full object-cover ${wpEffectClass}`}
            style={{
              filter: wp.blurPx ? `blur(${wp.blurPx}px)` : undefined,
            }}
          />
        ) : wp?.type === "image" && blobMediaUrl ? (
          <img
            src={blobMediaUrl}
            alt="Widget wallpaper"
            className={`w-full h-full object-cover ${wpEffectClass}`}
            style={{
              filter: wp.blurPx ? `blur(${wp.blurPx}px)` : undefined,
            }}
          />
        ) : (
          <div
            className={`w-full h-full ${wpEffectClass}`}
            style={{
              background: preset.gradientCss,
              filter: wp?.blurPx ? `blur(${wp.blurPx}px)` : undefined,
            }}
          />
        )}

        {/* Dimmer & Cinematic Vignette */}
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: `rgba(5, 5, 8, ${wp?.dimOpacity ?? 0.35})`,
            boxShadow:
              wp?.effect === "vignette-cinema"
                ? "inset 0 0 70px rgba(0,0,0,0.85)"
                : "inset 0 1px 0 rgba(255,255,255,0.12)",
          }}
        />
      </div>

      {/* Dynamic Island Header */}
      <div
        data-tauri-drag-region={isFixed ? undefined : true}
        className={`relative z-10 flex items-center justify-between px-3.5 py-2.5 border-b border-white/10 bg-black/25 backdrop-blur-md ${
          isFixed ? "cursor-default" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        <div className="flex items-center gap-2 pointer-events-none">
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{
              backgroundColor:
                settings?.defaultElements.accentColor ?? "#6366f1",
            }}
          />
          <span className="text-xs font-semibold tracking-wide">
            Pic-Reminder
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={toggleFixedHomeScreen}
            className={`p-1.5 rounded-full transition cursor-pointer ${
              isFixed
                ? "bg-amber-500/25 text-amber-300"
                : "hover:bg-white/15 text-zinc-300"
            }`}
            title={
              isFixed
                ? "Fixed on Home Screen (Click to unpin)"
                : "Floating (Click to fix to Home Screen)"
            }
          >
            {isFixed ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Pin className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={() => openQuickCaptureWindow()}
            className="p-1.5 rounded-full hover:bg-white/15 text-indigo-300 transition cursor-pointer"
            title="Quick Add Reminder"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              triggerScreenScanFlow(settings?.scanMode ?? "region")
            }
            className="p-1.5 rounded-full hover:bg-white/15 text-sky-300 transition cursor-pointer"
            title="Scan Screen"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setShowCalendar((v) => !v)}
            className={`p-1.5 rounded-full transition cursor-pointer ${
              showCalendar || selectedDate
                ? "bg-indigo-500/30 text-indigo-200"
                : "hover:bg-white/15 text-zinc-300"
            }`}
            title="Smart Calendar Filter"
          >
            <CalendarDays className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => openSettings("studio")}
            className="p-1.5 rounded-full hover:bg-white/15 text-zinc-200 transition cursor-pointer"
            title="Wallpaper & Design Settings"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showCalendar && (
        <div className="relative z-10">
          <SmartCalendar
            reminders={reminders}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            compact
          />
        </div>
      )}

      {/* Upcoming Reminders List */}
      <div className="relative z-10 flex-1 overflow-y-auto p-3 space-y-2">
        {visibleReminders.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-center mb-2.5">
              <Clock className="w-5 h-5 text-indigo-300" />
            </div>
            <p className="text-xs font-semibold text-white">
              No active reminders
            </p>
            <p className="text-[11px] mt-1 text-zinc-300">
              Press{" "}
              <span className="text-indigo-300 font-medium">
                Ctrl/Cmd+Shift+R
              </span>{" "}
              to add one fast.
            </p>
            <button
              onClick={() => openSettings("studio")}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/15 text-[11px] font-medium text-white backdrop-blur-md transition cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              Wallpaper & Settings
            </button>
          </div>
        ) : (
          visibleReminders.slice(0, 8).map((r) => {
            const isOverdue = new Date(r.triggerAt).getTime() <= Date.now();
            return (
              <div
                key={r.id}
                className={`flex items-center gap-2.5 p-2 rounded-2xl bg-black/40 backdrop-blur-md border border-white/15 transition`}
              >
                <img
                  src={resolvePictureSrc(r.pictureId, r.customPictureDataUrl)}
                  alt=""
                  className="w-9 h-9 rounded-xl object-cover shrink-0 border border-white/15"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate text-white">
                    {r.title}
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      isOverdue ? "text-rose-400 font-medium" : theme.textSecondary
                    }`}
                  >
                    {formatRelative(r.triggerAt)}
                  </div>
                </div>
                <button
                  onClick={() => handleComplete(r)}
                  className="p-1.5 rounded-full text-zinc-300 hover:text-emerald-400 hover:bg-emerald-500/15 transition cursor-pointer"
                  title="Mark Complete"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
