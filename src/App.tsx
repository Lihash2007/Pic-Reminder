import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import "./App.css";
import { loadReminders, loadSettings, saveReminder } from "./services/db";
import {
  openQuickCaptureWindow,
  syncGlobalShortcuts,
  triggerScreenScanFlow,
} from "./services/shortcuts";
import { DashboardWindow } from "./windows/DashboardWindow";
import { HoverAlertWindow } from "./windows/HoverAlertWindow";
import { QuickCaptureWindow } from "./windows/QuickCaptureWindow";
import { SnipOverlayWindow } from "./windows/SnipOverlayWindow";
import { WidgetWindow } from "./windows/WidgetWindow";

function isWithinQuietHours(start: string, end: string): boolean {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const s = sh * 60 + sm;
  const e = eh * 60 + em;
  if (s <= e) return mins >= s && mins <= e;
  return mins >= s || mins <= e;
}

function App() {
  const params = new URLSearchParams(window.location.search);
  const winType = params.get("window") ?? "main";

  useEffect(() => {
    if (winType !== "main") return;

    // Register global shortcuts & tray listeners once from main coordinator
    loadSettings().then((s) => syncGlobalShortcuts(s));

    const unlistenTrayQuick = listen("tray-quick-capture", () => {
      openQuickCaptureWindow();
    });
    const unlistenTrayScan = listen("tray-screen-scan", async () => {
      const s = await loadSettings();
      triggerScreenScanFlow(s.scanMode);
    });
    const unlistenToggleWidget = listen("toggle-widget-requested", async () => {
      await invoke("show_window", { label: "widget" });
    });

    // Background scheduler loop checking due reminders every 5 seconds
    const interval = setInterval(async () => {
      const [reminders, settings] = await Promise.all([
        loadReminders(),
        loadSettings(),
      ]);

      if (
        settings.quietHoursEnabled &&
        isWithinQuietHours(settings.quietHoursStart, settings.quietHoursEnd)
      ) {
        return;
      }

      const nowMs = Date.now();
      const due = reminders.find(
        (r) =>
          (r.status === "pending" || r.status === "snoozed") &&
          new Date(r.triggerAt).getTime() <= nowMs
      );

      if (due) {
        await saveReminder({
          ...due,
          status: "triggered",
          updatedAt: new Date().toISOString(),
        });
        await emit("reminders-updated");
        await invoke("position_hover_window", {
          position: settings.hoverPosition,
        });
        await invoke("show_window", { label: "hover-alert" });
        await emit("trigger-hover-alert", { reminder: due, settings });
      }
    }, 5000);

    return () => {
      unlistenTrayQuick.then((fn) => fn());
      unlistenTrayScan.then((fn) => fn());
      unlistenToggleWidget.then((fn) => fn());
      clearInterval(interval);
    };
  }, [winType]);

  switch (winType) {
    case "quick-capture":
      return <QuickCaptureWindow />;
    case "widget":
      return <WidgetWindow />;
    case "hover-alert":
      return <HoverAlertWindow />;
    case "snip-overlay":
      return <SnipOverlayWindow />;
    default:
      return <DashboardWindow />;
  }
}

export default App;
