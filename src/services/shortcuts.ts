import {
  register,
  unregisterAll,
} from "@tauri-apps/plugin-global-shortcut";
import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { ProSettings } from "../types/reminder";

export async function openQuickCaptureWindow() {
  await invoke("show_window", { label: "quick-capture" });
  await emit("quick-capture-opened");
}

export async function triggerScreenScanFlow(scanMode: "region" | "active-window") {
  try {
    const capture = await invoke<{
      width: number;
      height: number;
      dataUrl: string;
      tempPath: string;
    }>("capture_screen");

    if (scanMode === "active-window") {
      const text = await invoke<string>("ocr_full_screen", {
        sourcePath: capture.tempPath,
      });
      await invoke("show_window", { label: "quick-capture" });
      await emit("screen-scan-captured", {
        text,
        snippetDataUrl: capture.dataUrl,
      });
    } else {
      await invoke("show_window", { label: "snip-overlay" });
      await emit("snip-overlay-ready", capture);
    }
  } catch (err) {
    console.error("Screen scan failed:", err);
  }
}

export async function syncGlobalShortcuts(settings: ProSettings) {
  try {
    await unregisterAll();
  } catch {
    // ignore if none registered
  }

  try {
    if (settings.shortcutQuickCapture) {
      await register(settings.shortcutQuickCapture, async (event) => {
        if (event.state === "Pressed") {
          await openQuickCaptureWindow();
        }
      });
    }
  } catch (err) {
    console.warn("Failed to register quick capture shortcut:", err);
  }

  try {
    if (settings.shortcutScreenScan) {
      await register(settings.shortcutScreenScan, async (event) => {
        if (event.state === "Pressed") {
          await triggerScreenScanFlow(settings.scanMode);
        }
      });
    }
  } catch (err) {
    console.warn("Failed to register screen scan shortcut:", err);
  }

  try {
    if (settings.shortcutToggleWidget) {
      await register(settings.shortcutToggleWidget, async (event) => {
        if (event.state === "Pressed") {
          await emit("toggle-widget-requested");
        }
      });
    }
  } catch (err) {
    console.warn("Failed to register widget toggle shortcut:", err);
  }
}
