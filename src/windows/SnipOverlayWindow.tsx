import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";

interface CapturePayload {
  width: number;
  height: number;
  dataUrl: string;
  tempPath: string;
}

export const SnipOverlayWindow: React.FC = () => {
  const [capture, setCapture] = useState<CapturePayload | null>(null);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [currPos, setCurrPos] = useState<{ x: number; y: number } | null>(null);
  const [processing, setProcessing] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const unlisten = listen<CapturePayload>("snip-overlay-ready", (event) => {
      setCapture(event.payload);
      setStartPos(null);
      setCurrPos(null);
      setProcessing(false);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        invoke("hide_window", { label: "snip-overlay" });
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      unlisten.then((fn) => fn());
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const rect =
    startPos && currPos
      ? {
          left: Math.min(startPos.x, currPos.x),
          top: Math.min(startPos.y, currPos.y),
          width: Math.abs(currPos.x - startPos.x),
          height: Math.abs(currPos.y - startPos.y),
        }
      : null;

  const handleMouseUp = async () => {
    if (!rect || !capture || processing) {
      setStartPos(null);
      setCurrPos(null);
      return;
    }
    if (rect.width < 16 || rect.height < 16) {
      setStartPos(null);
      setCurrPos(null);
      return;
    }

    setProcessing(true);
    try {
      const scaleX = capture.width / window.innerWidth;
      const scaleY = capture.height / window.innerHeight;
      const result = await invoke<{ text: string; snippetDataUrl: string }>(
        "ocr_region",
        {
          sourcePath: capture.tempPath,
          x: Math.round(rect.left * scaleX),
          y: Math.round(rect.top * scaleY),
          width: Math.round(rect.width * scaleX),
          height: Math.round(rect.height * scaleY),
        }
      );

      await invoke("hide_window", { label: "snip-overlay" });
      await invoke("show_window", { label: "quick-capture" });
      await emit("screen-scan-captured", result);
    } catch (err) {
      console.error("Region OCR failed:", err);
      await invoke("hide_window", { label: "snip-overlay" });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 cursor-crosshair select-none overflow-hidden bg-black/70"
      onMouseDown={(e) => {
        if (processing) return;
        setStartPos({ x: e.clientX, y: e.clientY });
        setCurrPos({ x: e.clientX, y: e.clientY });
      }}
      onMouseMove={(e) => {
        if (!startPos || processing) return;
        setCurrPos({ x: e.clientX, y: e.clientY });
      }}
      onMouseUp={handleMouseUp}
    >
      {capture && (
        <img
          ref={imgRef}
          src={capture.dataUrl}
          alt="Screen capture"
          className="w-full h-full object-fill opacity-50 pointer-events-none"
        />
      )}

      <div className="fixed top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-slate-900/90 border border-white/15 text-xs text-slate-100 shadow-lg pointer-events-none">
        {processing
          ? "Scanning selected area with OCR..."
          : "Drag to scan any area on screen for a reminder · Press Esc to cancel"}
      </div>

      {rect && (
        <div
          className="fixed border-2 border-indigo-400 bg-indigo-400/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] pointer-events-none"
          style={{
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}
    </div>
  );
};
