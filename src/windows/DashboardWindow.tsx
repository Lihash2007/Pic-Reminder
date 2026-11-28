import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  ImagePlus,
  LayoutGrid,
  Lock,
  Palette,
  Pin,
  Play,
  Plus,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  BUILT_IN_PICTURES,
  resolvePictureSrc,
} from "../data/builtInPictures";
import { ISLAND_THEMES } from "../data/islandThemes";
import {
  deleteReminderById,
  loadReminders,
  loadSettings,
  loadTemplates,
  saveReminder,
  saveSettings,
  saveTemplates,
} from "../services/db";
import {
  openQuickCaptureWindow,
  syncGlobalShortcuts,
  triggerScreenScanFlow,
} from "../services/shortcuts";
import {
  AlertTemplate,
  HoverElementConfig,
  HoverPosition,
  IslandTheme,
  PriorityLevel,
  ProSettings,
  Reminder,
  WallpaperEffect,
  WidgetWallpaperConfig,
} from "../types/reminder";
import { SmartCalendar, toDateKey } from "../components/SmartCalendar";
import { WALLPAPER_PRESETS } from "../data/wallpapers";
import {
  loadWallpaperBlobUrl,
  saveWallpaperBlob,
} from "../services/mediaStore";

type TabId = "reminders" | "calendar" | "studio" | "advanced";

export const DashboardWindow: React.FC = () => {
  const [tab, setTab] = useState<TabId>("reminders");
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [settings, setSettings] = useState<ProSettings | null>(null);
  const [templates, setTemplates] = useState<AlertTemplate[]>([]);
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(() =>
    toDateKey(new Date())
  );
  const [previewUrgency, setPreviewUrgency] = useState<PriorityLevel>("urgent");
  const [wpPreviewUrl, setWpPreviewUrl] = useState<string | null>(null);
  const [manualTitle, setManualTitle] = useState("");
  const [manualMinutes, setManualMinutes] = useState(5);
  const [licenseInput, setLicenseInput] = useState("");
  const [licenseError, setLicenseError] = useState("");
  const [verifyingLicense, setVerifyingLicense] = useState(false);
  const [skipGate, setSkipGate] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const wpImageRef = useRef<HTMLInputElement>(null);
  const wpVideoRef = useRef<HTMLInputElement>(null);

  const refreshAll = async () => {
    const [r, s, t] = await Promise.all([
      loadReminders(),
      loadSettings(),
      loadTemplates(),
    ]);
    setReminders(r);
    setSettings(s);
    setTemplates(t);
    if (s.widgetWallpaper?.customMediaUrl === "idb:widget-wallpaper") {
      setWpPreviewUrl(await loadWallpaperBlobUrl("widget-wallpaper"));
    } else {
      setWpPreviewUrl(s.widgetWallpaper?.customMediaUrl ?? null);
    }
  };

  useEffect(() => {
    refreshAll();
    const unlisten = listen("reminders-updated", refreshAll);
    const unlistenTab = listen<TabId>("navigate-dashboard-tab", (e) => {
      setTab(e.payload);
    });
    return () => {
      unlisten.then((fn) => fn());
      unlistenTab.then((fn) => fn());
    };
  }, []);

  const flashSaved = (msg = "Saved!") => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(""), 2000);
  };

  const updateSettings = async (patch: Partial<ProSettings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      await saveSettings(next);
    } catch (err) {
      console.error("Failed to save settings:", err);
    }
    if (
      "shortcutQuickCapture" in patch ||
      "shortcutScreenScan" in patch ||
      "shortcutToggleWidget" in patch
    ) {
      await syncGlobalShortcuts(next);
    }
    if ("widgetFixedToDesktop" in patch) {
      await invoke("set_widget_fixed_mode", {
        fixed: next.widgetFixedToDesktop,
      });
    }
    await emit("settings-updated", next);
    flashSaved("Settings updated");
  };

  const updateDefaultElements = async (patch: Partial<HoverElementConfig>) => {
    if (!settings) return;
    await updateSettings({
      defaultElements: { ...settings.defaultElements, ...patch },
    });
  };

  const handleTestHoverAlert = async (
    reminder?: Reminder,
    urgencyOverride?: PriorityLevel
  ) => {
    if (!settings) return;
    const sample: Reminder = reminder ?? {
      id: "preview-" + Date.now(),
      title: "Standup Call with Design Team",
      notes: "Dynamic Island 3D hovering alert with custom picture & urgency.",
      triggerAt: new Date().toISOString(),
      recurrence: "none",
      priority: urgencyOverride ?? previewUrgency,
      status: "pending",
      pictureId: settings.defaultPictureId || "mascot-spark",
      customPictureDataUrl: settings.defaultCustomPictureDataUrl,
      source: "manual",
      elements: settings.defaultElements,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await invoke("position_hover_window", { position: settings.hoverPosition });
    await invoke("show_window", { label: "hover-alert" });
    await emit("trigger-hover-alert", { reminder: sample, settings });
  };

  const handleUploadPicture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !settings) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === "string") {
        const dataUrl = reader.result;
        const nextGallery = [dataUrl, ...(settings.customPictures ?? [])];
        await updateSettings({
          customPictures: nextGallery,
          defaultPictureId: "custom",
          defaultCustomPictureDataUrl: dataUrl,
        });
        flashSaved("3D Picture uploaded & selected!");
      }
    };
    reader.readAsDataURL(file);
  };

  const updateWallpaper = async (patch: Partial<WidgetWallpaperConfig>) => {
    if (!settings) return;
    await updateSettings({
      widgetWallpaper: { ...settings.widgetWallpaper, ...patch },
    });
  };

  const handleUploadWallpaper = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mediaType: "image" | "video"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await saveWallpaperBlob("widget-wallpaper", file);
    setWpPreviewUrl(URL.createObjectURL(file));
    await updateWallpaper({
      type: mediaType,
      customMediaUrl: "idb:widget-wallpaper",
    });
    flashSaved(
      mediaType === "video"
        ? "Video wallpaper applied!"
        : "Image wallpaper applied!"
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ reminders, settings }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pic-reminder-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!settings) {
    return (
      <div className="h-full w-full bg-[#050507] text-slate-300 flex items-center justify-center text-sm">
        Loading Pic-reminder...
      </div>
    );
  }

  const handleActivateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseInput.trim() || verifyingLicense) return;
    setVerifyingLicense(true);
    setLicenseError("");
    try {
      const res = await invoke<{
        success: boolean;
        message: string;
        email?: string;
      }>("verify_gumroad_license", { licenseKey: licenseInput.trim() });
      if (res.success) {
        await updateSettings({
          licenseVerified: true,
          licenseKey: licenseInput.trim(),
          licenseEmail: res.email,
        });
        flashSaved("License activated!");
      } else {
        setLicenseError(res.message);
      }
    } catch (err) {
      setLicenseError(String(err));
    } finally {
      setVerifyingLicense(false);
    }
  };

  if (!settings.licenseVerified && !skipGate) {
    return (
      <div className="h-full w-full bg-[#050507] text-white flex items-center justify-center p-6">
        <form
          onSubmit={handleActivateLicense}
          className="w-full max-w-md p-7 rounded-3xl bg-[#0e0e14] border border-white/15 shadow-2xl space-y-5 text-center"
        >
          <img
            src="/logo.png"
            alt="Pic-reminder"
            className="w-16 h-16 rounded-2xl mx-auto object-cover bg-white/10 shadow-lg"
          />
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Activate Pic-reminder
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Enter your Gumroad license key to unlock your desktop reminder studio.
            </p>
          </div>
          <input
            type="text"
            value={licenseInput}
            onChange={(e) => setLicenseInput(e.target.value)}
            placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"
            className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/15 text-center text-sm font-mono tracking-wider text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
          />
          {licenseError && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
              {licenseError}
            </div>
          )}
          <button
            type="submit"
            disabled={!licenseInput.trim() || verifyingLicense}
            className="w-full py-3 rounded-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
          >
            {verifyingLicense ? "Verifying with Gumroad..." : "Activate License"}
          </button>
          <button
            type="button"
            onClick={() => setSkipGate(true)}
            className="text-[11px] text-zinc-500 hover:text-zinc-300 cursor-pointer"
          >
            Continue in Preview Mode
          </button>
        </form>
      </div>
    );
  }

  const activeReminders = reminders.filter((r) => r.status !== "completed");
  const completedReminders = reminders.filter((r) => r.status === "completed");
  const previewTheme =
    ISLAND_THEMES[settings.defaultElements.islandTheme ?? "obsidian-island"];

  return (
    <div className="h-full w-full bg-[#050507] text-slate-100 flex overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 bg-[#0b0b10] border-r border-white/10 flex flex-col justify-between p-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5 px-2 mb-6">
            <img
              src="/logo.png"
              alt="Pic-reminder"
              className="w-9 h-9 rounded-2xl object-cover bg-white/10 shadow-lg"
            />
            <div>
              <div className="font-bold text-sm tracking-tight">
                Pic-reminder
              </div>
              <div className="text-[11px] text-zinc-400">
                Dynamic Island Studio
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { id: "reminders", label: "Reminders", icon: LayoutGrid },
              { id: "calendar", label: "Calendar", icon: CalendarDays },
              { id: "studio", label: "Design Studio", icon: Palette },
              { id: "advanced", label: "Advanced Settings", icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as TabId)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-medium transition cursor-pointer ${
                    active
                      ? "bg-white/10 text-white border border-white/15"
                      : "text-zinc-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 space-y-2">
            <button
              onClick={() => openQuickCaptureWindow()}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Quick Capture
            </button>
            <button
              onClick={() => triggerScreenScanFlow(settings.scanMode)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-sky-300 text-xs font-medium transition cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Scan Screen
            </button>
          </div>
        </div>

        {/* Home Screen Widget Pin Card */}
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
          <div className="flex items-center justify-between text-xs font-semibold text-white">
            <span className="flex items-center gap-1.5">
              {settings.widgetFixedToDesktop ? (
                <Lock className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <Pin className="w-3.5 h-3.5 text-indigo-300" />
              )}
              Home Screen Widget
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            {settings.widgetFixedToDesktop
              ? "Fixed in place on your home screen."
              : "Floating above windows & draggable."}
          </p>
          <button
            onClick={() =>
              updateSettings({
                widgetFixedToDesktop: !settings.widgetFixedToDesktop,
              })
            }
            className="mt-2.5 w-full py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition cursor-pointer"
          >
            {settings.widgetFixedToDesktop
              ? "Switch to Floating"
              : "Fix to Home Screen"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">
              {tab === "reminders" && "Your Reminders"}
              {tab === "calendar" && "Smart Reminder Calendar"}
              {tab === "studio" && "Dynamic Island & 3D Design Studio"}
              {tab === "advanced" && "Advanced Settings & Shortcuts"}
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              {tab === "reminders" &&
                "Capture via shortcut, scan your screen, or preview your 3D hovering island."}
              {tab === "calendar" &&
                "Browse upcoming reminders by date and schedule directly."}
              {tab === "studio" &&
                "Choose Apple-inspired Island themes, 3D motion, urgency styles & custom pictures."}
              {tab === "advanced" &&
                "Customize global hotkeys, screen scan mode, focus hours, and backups."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-medium">
                {savedNotice}
              </span>
            )}
            <button
              onClick={() => handleTestHoverAlert()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Test 3D Island Hover
            </button>
          </div>
        </div>

        {/* TAB 1: REMINDERS */}
        {tab === "reminders" && (
          <div className="space-y-6">
            <section>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
                Active & Upcoming ({activeReminders.length})
              </h2>
              {activeReminders.length === 0 ? (
                <div className="p-8 rounded-3xl border border-dashed border-white/15 bg-white/[0.02] text-center">
                  <p className="text-sm text-zinc-200 font-medium">
                    No active reminders yet
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    Press{" "}
                    <kbd className="px-2 py-0.5 rounded-full bg-white/10 text-indigo-300">
                      {settings.shortcutQuickCapture}
                    </kbd>{" "}
                    to type one, or{" "}
                    <kbd className="px-2 py-0.5 rounded-full bg-white/10 text-sky-300">
                      {settings.shortcutScreenScan}
                    </kbd>{" "}
                    to scan your screen.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {activeReminders.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center gap-4 p-3.5 rounded-3xl bg-[#0e0e14] border border-white/10 hover:border-white/20 transition"
                    >
                      <img
                        src={resolvePictureSrc(
                          r.pictureId,
                          r.customPictureDataUrl
                        )}
                        alt=""
                        className="w-12 h-12 rounded-2xl object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white truncate">
                            {r.title}
                          </span>
                          {r.source === "screen-scan" && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-medium">
                              Screen Scan
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {new Date(r.triggerAt).toLocaleString()} ·{" "}
                          <span className="capitalize">{r.priority}</span>
                          {r.recurrence !== "none" && ` · Repeats ${r.recurrence}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleTestHoverAlert(r)}
                          className="p-2 rounded-full hover:bg-indigo-500/20 text-indigo-300 transition cursor-pointer"
                          title="Preview 3D Hover Alert"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            await saveReminder({
                              ...r,
                              status: "completed",
                              updatedAt: new Date().toISOString(),
                            });
                            await emit("reminders-updated");
                            refreshAll();
                          }}
                          className="p-2 rounded-full hover:bg-emerald-500/20 text-emerald-400 transition cursor-pointer"
                          title="Mark Done"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            await deleteReminderById(r.id);
                            await emit("reminders-updated");
                            refreshAll();
                          }}
                          className="p-2 rounded-full hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {completedReminders.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                  Completed ({completedReminders.length})
                </h2>
                <div className="grid gap-2 opacity-70">
                  {completedReminders.slice(0, 5).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#0e0e14]/60 border border-white/5 text-xs"
                    >
                      <span className="line-through text-zinc-400">
                        {r.title}
                      </span>
                      <button
                        onClick={async () => {
                          await deleteReminderById(r.id);
                          await emit("reminders-updated");
                          refreshAll();
                        }}
                        className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB: SMART CALENDAR */}
        {tab === "calendar" && (
          <div className="grid grid-cols-5 gap-6">
            <div className="col-span-3">
              <SmartCalendar
                reminders={reminders}
                selectedDate={selectedCalDate}
                onSelectDate={setSelectedCalDate}
              />
            </div>
            <div className="col-span-2 p-5 rounded-3xl bg-[#0e0e14] border border-white/10 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {selectedCalDate
                      ? new Date(selectedCalDate + "T00:00:00").toLocaleDateString(
                          undefined,
                          { weekday: "long", month: "short", day: "numeric" }
                        )
                      : "All Dates"}
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Scheduled reminders for this day
                  </p>
                </div>
                <button
                  onClick={() => openQuickCaptureWindow()}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              <div className="space-y-2.5 flex-1 overflow-y-auto">
                {reminders
                  .filter(
                    (r) =>
                      r.status !== "completed" &&
                      (!selectedCalDate ||
                        toDateKey(new Date(r.triggerAt)) === selectedCalDate)
                  )
                  .map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/10"
                    >
                      <img
                        src={resolvePictureSrc(
                          r.pictureId,
                          r.customPictureDataUrl
                        )}
                        alt=""
                        className="w-10 h-10 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {r.title}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {new Date(r.triggerAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                {reminders.filter(
                  (r) =>
                    r.status !== "completed" &&
                    (!selectedCalDate ||
                      toDateKey(new Date(r.triggerAt)) === selectedCalDate)
                ).length === 0 && (
                  <div className="py-12 text-center text-xs text-zinc-500">
                    No reminders scheduled for this day.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DYNAMIC ISLAND & 3D DESIGN STUDIO */}
        {tab === "studio" && (
          <div className="space-y-6">
            {/* Live Interactive Dynamic Island 3D Preview */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-indigo-950/40 via-[#0d0d14] to-violet-950/30 border border-white/10">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
                  <Sparkles className="w-4 h-4" />
                  Live 3D Dynamic Island Preview
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-zinc-400 mr-1">Test Urgency:</span>
                  {(["low", "medium", "high", "urgent"] as PriorityLevel[]).map(
                    (lvl) => (
                      <button
                        key={lvl}
                        onClick={() => setPreviewUrgency(lvl)}
                        className={`px-2.5 py-1 rounded-full capitalize cursor-pointer transition ${
                          previewUrgency === lvl
                            ? "bg-white text-black font-semibold"
                            : "bg-white/10 text-zinc-300 hover:bg-white/15"
                        }`}
                      >
                        {lvl}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center py-2">
                <div
                  className={`relative w-[370px] overflow-hidden ${
                    settings.defaultElements.pillRadius === "sharp"
                      ? "rounded-2xl"
                      : settings.defaultElements.pillRadius === "rounded"
                      ? "rounded-[28px]"
                      : "rounded-[34px]"
                  } ${previewTheme.containerClass} border ${
                    previewTheme.innerBorder
                  } ${previewTheme.textPrimary} px-3.5 py-3 shadow-2xl ${
                    previewUrgency === "urgent"
                      ? "animate-pendulum-urgent"
                      : "animate-pendulum-hang"
                  }`}
                  style={{
                    boxShadow:
                      previewUrgency === "urgent"
                        ? "0 18px 46px -10px rgba(244,63,94,0.55)"
                        : `0 18px 44px -12px ${settings.defaultElements.accentColor}55`,
                  }}
                >
                  {(settings.defaultElements.hoverStyleMode === "all-in-one" ||
                    settings.defaultElements.hoverStyleMode === "spatial-3d" ||
                    !settings.defaultElements.hoverStyleMode) && (
                    <div className="absolute top-2.5 right-3.5 flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 animate-peek-down">
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor:
                            settings.defaultElements.accentColor,
                        }}
                      />
                      <span className="text-[9px] font-semibold uppercase opacity-85">
                        Live
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-3.5">
                    {settings.defaultElements.showPicture && (
                      <div className="relative shrink-0">
                        {settings.defaultElements.showCountdownRing && (
                          <div
                            className="absolute -inset-1 rounded-2xl animate-ping opacity-30"
                            style={{
                              border: `2px solid ${settings.defaultElements.accentColor}`,
                            }}
                          />
                        )}
                        <img
                          src={resolvePictureSrc(
                            settings.defaultPictureId || "mascot-spark",
                            settings.defaultCustomPictureDataUrl
                          )}
                          alt="3D preview"
                          className={`relative w-12 h-12 rounded-2xl object-cover shadow-lg ${
                            settings.defaultElements.motionStyle === "pulse-pop"
                              ? "animate-high-bob"
                              : settings.defaultElements.motionStyle !== "calm"
                              ? "animate-float-3d"
                              : ""
                          }`}
                        />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        {settings.defaultElements.showTimeBadge && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] ${previewTheme.pillBg}`}
                          >
                            <Clock className="w-3 h-3" /> 12:30 PM
                          </span>
                        )}
                        {settings.defaultElements.showPriorityTag && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/35 text-rose-200">
                            {previewUrgency === "urgent" && (
                              <Flame className="w-3 h-3" />
                            )}
                            {previewUrgency}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-semibold truncate">
                        Important Client Demo — Join Room
                      </div>
                      {settings.defaultElements.showNotes && (
                        <div className={`mt-0.5 text-[11px] truncate ${previewTheme.textSecondary}`}>
                          Custom notes & context appear here.
                        </div>
                      )}
                    </div>
                  </div>
                  {settings.defaultElements.showQuickSnooze && (
                    <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-1">
                        <span className={`px-2 py-0.5 rounded-full ${previewTheme.pillBg}`}>+5m</span>
                        <span className={`px-2 py-0.5 rounded-full ${previewTheme.pillBg}`}>+15m</span>
                        <span className={`px-2 py-0.5 rounded-full ${previewTheme.pillBg}`}>+1h</span>
                      </div>
                      <span
                        className="px-2.5 py-0.5 rounded-full text-white font-semibold"
                        style={{ backgroundColor: settings.defaultElements.accentColor }}
                      >
                        Done
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Widget Wallpaper & Video Wallpaper Studio */}
            <div className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Widget Wallpaper & Video Wallpaper Studio
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Set custom image or looping MP4/WebM video wallpapers with cinematic effects.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => wpImageRef.current?.click()}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                  >
                    Upload Image
                  </button>
                  <button
                    onClick={() => wpVideoRef.current?.click()}
                    className="px-3 py-1.5 rounded-full bg-indigo-500/25 hover:bg-indigo-500/40 text-xs font-medium text-indigo-200 cursor-pointer"
                  >
                    Upload Video (MP4/WebM)
                  </button>
                  <input
                    ref={wpImageRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadWallpaper(e, "image")}
                    className="hidden"
                  />
                  <input
                    ref={wpVideoRef}
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={(e) => handleUploadWallpaper(e, "video")}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Live Wallpaper Effect Preview */}
              <div className="relative h-28 w-full rounded-2xl overflow-hidden border border-white/15">
                {settings.widgetWallpaper.type === "video" && wpPreviewUrl ? (
                  <video
                    key={wpPreviewUrl}
                    src={wpPreviewUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className={`w-full h-full object-cover ${
                      settings.widgetWallpaper.effect === "ken-burns"
                        ? "animate-ken-burns"
                        : settings.widgetWallpaper.effect === "aurora-mesh"
                        ? "animate-aurora-shift"
                        : settings.widgetWallpaper.effect === "ambient-pulse"
                        ? "animate-pulse"
                        : ""
                    }`}
                    style={{
                      filter: settings.widgetWallpaper.blurPx
                        ? `blur(${settings.widgetWallpaper.blurPx}px)`
                        : undefined,
                    }}
                  />
                ) : settings.widgetWallpaper.type === "image" && wpPreviewUrl ? (
                  <img
                    src={wpPreviewUrl}
                    alt="Wallpaper preview"
                    className={`w-full h-full object-cover ${
                      settings.widgetWallpaper.effect === "ken-burns"
                        ? "animate-ken-burns"
                        : settings.widgetWallpaper.effect === "aurora-mesh"
                        ? "animate-aurora-shift"
                        : settings.widgetWallpaper.effect === "ambient-pulse"
                        ? "animate-pulse"
                        : ""
                    }`}
                    style={{
                      filter: settings.widgetWallpaper.blurPx
                        ? `blur(${settings.widgetWallpaper.blurPx}px)`
                        : undefined,
                    }}
                  />
                ) : (
                  <div
                    className={`w-full h-full ${
                      settings.widgetWallpaper.effect === "ken-burns"
                        ? "animate-ken-burns"
                        : settings.widgetWallpaper.effect === "aurora-mesh"
                        ? "animate-aurora-shift"
                        : settings.widgetWallpaper.effect === "ambient-pulse"
                        ? "animate-pulse"
                        : ""
                    }`}
                    style={{
                      background:
                        (
                          WALLPAPER_PRESETS.find(
                            (p) => p.id === settings.widgetWallpaper.presetId
                          ) ?? WALLPAPER_PRESETS[0]
                        ).gradientCss,
                      filter: settings.widgetWallpaper.blurPx
                        ? `blur(${settings.widgetWallpaper.blurPx}px)`
                        : undefined,
                    }}
                  />
                )}
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  style={{
                    backgroundColor: `rgba(5,5,8,${settings.widgetWallpaper.dimOpacity})`,
                    boxShadow:
                      settings.widgetWallpaper.effect === "vignette-cinema"
                        ? "inset 0 0 60px rgba(0,0,0,0.9)"
                        : undefined,
                  }}
                >
                  <span className="px-3 py-1 rounded-full bg-black/50 border border-white/15 text-[11px] font-medium text-white backdrop-blur-md">
                    Live Wallpaper Preview ({settings.widgetWallpaper.effect})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                {WALLPAPER_PRESETS.map((wp) => {
                  const active =
                    settings.widgetWallpaper.type === "preset" &&
                    settings.widgetWallpaper.presetId === wp.id;
                  return (
                    <button
                      key={wp.id}
                      onClick={() =>
                        updateWallpaper({ type: "preset", presetId: wp.id })
                      }
                      className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? "border-indigo-400 bg-indigo-500/15"
                          : "border-white/10 bg-white/[0.03] hover:border-white/25"
                      }`}
                    >
                      <div
                        className="h-12 w-full rounded-xl mb-2 border border-white/10"
                        style={{ background: wp.gradientCss }}
                      />
                      <div className="text-xs font-semibold text-white">
                        {wp.name}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {wp.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Wallpaper Motion Effect
                  </label>
                  <select
                    value={settings.widgetWallpaper.effect}
                    onChange={(e) =>
                      updateWallpaper({
                        effect: e.target.value as WallpaperEffect,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white"
                  >
                    <option value="aurora-mesh">Aurora Color Shift</option>
                    <option value="ken-burns">Ken Burns Slow Zoom</option>
                    <option value="vignette-cinema">Cinematic Vignette</option>
                    <option value="ambient-pulse">Ambient Pulse</option>
                    <option value="none">Static</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Wallpaper Blur ({settings.widgetWallpaper.blurPx}px)
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="16"
                    step="1"
                    value={settings.widgetWallpaper.blurPx}
                    onChange={(e) =>
                      updateWallpaper({ blurPx: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-indigo-500 mt-2"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Readability Dimmer (
                    {Math.round(settings.widgetWallpaper.dimOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="0.85"
                    step="0.05"
                    value={settings.widgetWallpaper.dimOpacity}
                    onChange={(e) =>
                      updateWallpaper({
                        dimOpacity: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-500 mt-2"
                  />
                </div>
              </div>
            </div>

            {/* Island Themes Grid */}
            <div className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10">
              <h2 className="text-sm font-semibold text-white mb-3">
                Apple-Inspired Dynamic Island Themes
              </h2>
              <div className="grid grid-cols-3 gap-3">
                {(Object.keys(ISLAND_THEMES) as IslandTheme[]).map((key) => {
                  const t = ISLAND_THEMES[key];
                  const active = settings.defaultElements.islandTheme === key;
                  return (
                    <button
                      key={key}
                      onClick={() => updateDefaultElements({ islandTheme: key })}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? "border-indigo-400 bg-indigo-500/15"
                          : "border-white/10 bg-white/[0.03] hover:border-white/25"
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">
                        {t.name}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {t.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              {/* Manual 3D Emote Reminder Creator */}
              <div className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    3D Emote Reminder (Manual Image)
                  </h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Enter/upload any image as your 3D emote and schedule a Dynamic Island reminder.
                  </p>
                </div>

                <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                  <img
                    src={resolvePictureSrc(
                      settings.defaultPictureId || "mascot-spark",
                      settings.defaultCustomPictureDataUrl
                    )}
                    alt="Active 3D Emote"
                    className="w-14 h-14 rounded-2xl object-cover border border-white/15 animate-float-3d shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-white">
                      Active 3D Emote
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Pick from the library or upload your own PNG/JPG/GIF.
                    </p>
                    <button
                      onClick={() => fileRef.current?.click()}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/25 hover:bg-indigo-500/40 text-indigo-200 text-[11px] font-medium cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Enter / Upload Image
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <input
                    type="text"
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="What should this 3D emote remind you?"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
                  />
                  <div className="flex items-center gap-2">
                    <select
                      value={manualMinutes}
                      onChange={(e) =>
                        setManualMinutes(parseInt(e.target.value, 10))
                      }
                      className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white"
                    >
                      <option value={1}>In 1 minute</option>
                      <option value={5}>In 5 minutes</option>
                      <option value={15}>In 15 minutes</option>
                      <option value={30}>In 30 minutes</option>
                      <option value={60}>In 1 hour</option>
                    </select>
                    <button
                      disabled={!manualTitle.trim()}
                      onClick={async () => {
                        const now = new Date();
                        const triggerAt = new Date(
                          now.getTime() + manualMinutes * 60000
                        ).toISOString();
                        await saveReminder({
                          id: crypto.randomUUID(),
                          title: manualTitle.trim(),
                          notes: "",
                          triggerAt,
                          recurrence: "none",
                          priority: previewUrgency,
                          status: "pending",
                          pictureId: settings.defaultPictureId || "mascot-spark",
                          customPictureDataUrl:
                            settings.defaultCustomPictureDataUrl,
                          source: "manual",
                          elements: settings.defaultElements,
                          createdAt: now.toISOString(),
                          updatedAt: now.toISOString(),
                        });
                        setManualTitle("");
                        await emit("reminders-updated");
                        refreshAll();
                        flashSaved("3D Emote Reminder scheduled!");
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white font-semibold cursor-pointer transition"
                    >
                      Remind Me
                    </button>
                  </div>
                </div>
              </div>

              {/* Picture Library & Templates */}
              <div className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    3D Picture Library (Built-in & Uploaded)
                  </h2>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-500/20 hover:bg-indigo-500/35 text-indigo-200 text-xs font-medium cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Upload Picture
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPicture}
                    className="hidden"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {BUILT_IN_PICTURES.map((pic) => {
                    const isActive =
                      settings.defaultPictureId === pic.id &&
                      !settings.defaultCustomPictureDataUrl;
                    return (
                      <button
                        key={pic.id}
                        onClick={() =>
                          updateSettings({
                            defaultPictureId: pic.id,
                            defaultCustomPictureDataUrl: undefined,
                          })
                        }
                        className={`p-2.5 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer ${
                          isActive
                            ? "bg-indigo-500/20 border-indigo-400 shadow-lg"
                            : "bg-white/[0.04] border-white/10 hover:border-white/25"
                        }`}
                      >
                        <img
                          src={pic.svgDataUrl}
                          alt={pic.name}
                          className="w-12 h-12 rounded-xl"
                        />
                        <span className="mt-1.5 text-[11px] font-medium text-zinc-200">
                          {pic.name}
                        </span>
                      </button>
                    );
                  })}
                  {(settings.customPictures ?? []).map((src, idx) => {
                    const isActive =
                      settings.defaultCustomPictureDataUrl === src;
                    return (
                      <button
                        key={idx}
                        onClick={() =>
                          updateSettings({
                            defaultPictureId: "custom",
                            defaultCustomPictureDataUrl: src,
                          })
                        }
                        className={`p-2.5 rounded-2xl border flex flex-col items-center text-center transition cursor-pointer ${
                          isActive
                            ? "bg-indigo-500/20 border-indigo-400 shadow-lg"
                            : "bg-white/[0.04] border-white/10 hover:border-indigo-400/50"
                        }`}
                      >
                        <img
                          src={src}
                          alt="Custom"
                          className="w-12 h-12 rounded-xl object-cover"
                        />
                        <span className="mt-1.5 text-[11px] font-medium text-indigo-200">
                          Uploaded #{idx + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-zinc-300">
                      Saved Island Templates
                    </span>
                    <button
                      onClick={async () => {
                        const next: AlertTemplate = {
                          id: "tpl-" + Date.now(),
                          name: `Island Style ${templates.length + 1}`,
                          pictureId: "mascot-spark",
                          elements: settings.defaultElements,
                        };
                        const updated = [...templates, next];
                        setTemplates(updated);
                        await saveTemplates(updated);
                        flashSaved("Template saved");
                      }}
                      className="text-[11px] text-indigo-300 hover:text-indigo-200 cursor-pointer"
                    >
                      + Save Current Style
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {templates.map((t) => (
                      <button
                        key={t.id}
                        onClick={() =>
                          updateSettings({ defaultElements: t.elements })
                        }
                        className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs text-zinc-200 cursor-pointer"
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ADVANCED SETTINGS */}
        {tab === "advanced" && (
          <div className="grid grid-cols-2 gap-6">
            <div className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10 space-y-4">
              <h2 className="text-sm font-semibold text-white">
                Global Keyboard Shortcuts
              </h2>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Quick Text Capture Shortcut
                  </label>
                  <input
                    type="text"
                    value={settings.shortcutQuickCapture}
                    onChange={(e) =>
                      updateSettings({ shortcutQuickCapture: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Screen Scan Shortcut
                  </label>
                  <input
                    type="text"
                    value={settings.shortcutScreenScan}
                    onChange={(e) =>
                      updateSettings({ shortcutScreenScan: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Default Screen Scan Mode
                  </label>
                  <select
                    value={settings.scanMode}
                    onChange={(e) =>
                      updateSettings({
                        scanMode: e.target.value as "region" | "active-window",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white"
                  >
                    <option value="region">Drag Region Snip + OCR</option>
                    <option value="active-window">Full Screen Instant OCR</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10 space-y-4">
              <h2 className="text-sm font-semibold text-white">
                Island Position, Widget & Focus Rules
              </h2>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">
                    Hover Island Position
                  </label>
                  <select
                    value={settings.hoverPosition}
                    onChange={(e) =>
                      updateSettings({
                        hoverPosition: e.target.value as HoverPosition,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white"
                  >
                    <option value="top-center">
                      Top Center (Apple Dynamic Island)
                    </option>
                    <option value="top-right">Top Right</option>
                    <option value="top-left">Top Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="center">Center Screen</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">
                    Hover Island Size
                  </label>
                  <select
                    value={settings.hoverSizeMode ?? "small-island"}
                    onChange={(e) =>
                      updateSettings({
                        hoverSizeMode: e.target.value as
                          | "small-island"
                          | "full-island",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white"
                  >
                    <option value="small-island">
                      Small Touch Island (Tap for OK / 5 min)
                    </option>
                    <option value="full-island">
                      Full Dynamic Island Card
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1">
                    Hover Island Opacity ({Math.round(settings.hoverOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0.65"
                    max="1"
                    step="0.05"
                    value={settings.hoverOpacity}
                    onChange={(e) =>
                      updateSettings({ hoverOpacity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.04] border border-white/5 cursor-pointer">
                  <span>Fix Widget to Home Screen (Desktop Pin)</span>
                  <input
                    type="checkbox"
                    checked={settings.widgetFixedToDesktop}
                    onChange={(e) =>
                      updateSettings({ widgetFixedToDesktop: e.target.checked })
                    }
                    className="accent-indigo-500 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.04] border border-white/5 cursor-pointer">
                  <span>Play Alert Chime Sound</span>
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) =>
                      updateSettings({ soundEnabled: e.target.checked })
                    }
                    className="accent-indigo-500 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.04] border border-white/5 cursor-pointer">
                  <span>Quiet Hours (Mute 22:00 – 07:00)</span>
                  <input
                    type="checkbox"
                    checked={settings.quietHoursEnabled}
                    onChange={(e) =>
                      updateSettings({ quietHoursEnabled: e.target.checked })
                    }
                    className="accent-indigo-500 w-4 h-4"
                  />
                </label>

                <button
                  onClick={handleExportJson}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Reminders & Settings (JSON)
                </button>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">
                    Gumroad License:{" "}
                    <strong className="text-white">
                      {settings.licenseVerified
                        ? `Active (${settings.licenseEmail ?? "Verified"})`
                        : "Not Activated"}
                    </strong>
                  </span>
                  {settings.licenseVerified && (
                    <button
                      onClick={() =>
                        updateSettings({
                          licenseVerified: false,
                          licenseKey: undefined,
                          licenseEmail: undefined,
                        })
                      }
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Deactivate
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
