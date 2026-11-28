export type PriorityLevel = "low" | "medium" | "high" | "urgent";

export type RecurrenceRule =
  | "none"
  | "daily"
  | "weekdays"
  | "weekly"
  | "monthly";

export type ReminderStatus = "pending" | "triggered" | "snoozed" | "completed";

export type HoverPosition =
  | "top-center"
  | "top-right"
  | "top-left"
  | "bottom-right"
  | "bottom-left"
  | "center";

export type IslandTheme =
  | "obsidian-island"
  | "frosted-glass"
  | "midnight-neon"
  | "aurora-glow"
  | "cyber-amber"
  | "warm-minimal";

export type MotionStyle = "3d-float" | "3d-tilt" | "pulse-pop" | "calm";

export type HangingTreeStyle =
  | "botanical-branch"
  | "bonsai-bough"
  | "island-cord";

export type HoverStyleMode =
  | "all-in-one"
  | "liquid-island"
  | "spatial-3d"
  | "tree-canopy"
  | "cinema-strip";

export type WallpaperType = "preset" | "image" | "video";

export type WallpaperEffect =
  | "none"
  | "ken-burns"
  | "aurora-mesh"
  | "ambient-pulse"
  | "vignette-cinema";

export interface WidgetWallpaperConfig {
  type: WallpaperType;
  presetId: string;
  customMediaUrl?: string; // DataURL or ObjectURL for image/video
  effect: WallpaperEffect;
  blurPx: number; // 0 - 16
  dimOpacity: number; // 0.1 - 0.85
}

export interface HoverElementConfig {
  showPicture: boolean;
  showTimeBadge: boolean;
  showPriorityTag: boolean;
  showCountdownRing: boolean;
  showQuickSnooze: boolean;
  showNotes: boolean;
  accentColor: string;
  islandTheme: IslandTheme;
  motionStyle: MotionStyle;
  enable3dDepth: boolean;
  pillRadius: "full" | "rounded" | "sharp";
  hangingTreeStyle: HangingTreeStyle;
  hoverStyleMode: HoverStyleMode;
}

export interface Reminder {
  id: string;
  title: string;
  notes: string;
  triggerAt: string; // ISO string
  recurrence: RecurrenceRule;
  priority: PriorityLevel;
  status: ReminderStatus;
  pictureId: string; // built-in id or "custom"
  customPictureDataUrl?: string;
  source: "manual" | "screen-scan";
  screenSnippet?: string;
  elements: HoverElementConfig;
  createdAt: string;
  updatedAt: string;
}

export interface AlertTemplate {
  id: string;
  name: string;
  pictureId: string;
  customPictureDataUrl?: string;
  elements: HoverElementConfig;
}

export interface ProSettings {
  shortcutQuickCapture: string;
  shortcutScreenScan: string;
  shortcutToggleWidget: string;
  scanMode: "region" | "active-window";
  scanEngine: "local-ocr" | "ai-vision";
  aiVisionEndpoint: string;
  aiVisionApiKey: string;
  excludedApps: string[];
  hoverPosition: HoverPosition;
  hoverSizeMode: "small-island" | "full-island";
  hoverOpacity: number; // 0.65 to 1.0
  widgetOpacity: number; // 0.5 to 1.0
  widgetFixedToDesktop: boolean;
  widgetWallpaper: WidgetWallpaperConfig;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // "22:00"
  quietHoursEnd: string; // "07:00"
  nagIntervalMinutes: number; // 0 = off, else 5, 10, 15
  defaultSnoozeMinutes: number;
  soundEnabled: boolean;
  launchAtStartup: boolean;
  licenseKey?: string;
  licenseEmail?: string;
  licenseVerified?: boolean;
  defaultPictureId: string;
  defaultCustomPictureDataUrl?: string;
  customPictures: string[];
  defaultElements: HoverElementConfig;
}

export interface BuiltInPicture {
  id: string;
  name: string;
  category: "mascot" | "focus" | "wellness" | "work";
  emoji: string;
  bgGradient: string;
  svgDataUrl: string;
}
