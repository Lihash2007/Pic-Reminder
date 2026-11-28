import Database from "@tauri-apps/plugin-sql";
import {
  AlertTemplate,
  HoverElementConfig,
  ProSettings,
  Reminder,
} from "../types/reminder";

export const DEFAULT_ELEMENTS: HoverElementConfig = {
  showPicture: true,
  showTimeBadge: true,
  showPriorityTag: true,
  showCountdownRing: true,
  showQuickSnooze: true,
  showNotes: true,
  accentColor: "#6366f1",
  islandTheme: "obsidian-island",
  motionStyle: "3d-float",
  enable3dDepth: true,
  pillRadius: "full",
  hangingTreeStyle: "botanical-branch",
  hoverStyleMode: "all-in-one",
};

export const DEFAULT_SETTINGS: ProSettings = {
  shortcutQuickCapture: "CommandOrControl+Shift+R",
  shortcutScreenScan: "CommandOrControl+Shift+S",
  shortcutToggleWidget: "CommandOrControl+Shift+W",
  scanMode: "region",
  scanEngine: "local-ocr",
  aiVisionEndpoint: "",
  aiVisionApiKey: "",
  excludedApps: ["1Password", "Bitwarden", "KeePass"],
  hoverPosition: "top-center",
  hoverSizeMode: "small-island",
  hoverOpacity: 0.97,
  widgetOpacity: 0.96,
  widgetFixedToDesktop: false,
  widgetWallpaper: {
    type: "preset",
    presetId: "wp-nebula",
    effect: "aurora-mesh",
    blurPx: 2,
    dimOpacity: 0.35,
  },
  quietHoursEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
  nagIntervalMinutes: 0,
  defaultSnoozeMinutes: 10,
  soundEnabled: true,
  launchAtStartup: false,
  licenseVerified: false,
  defaultPictureId: "mascot-spark",
  customPictures: [],
  defaultElements: DEFAULT_ELEMENTS,
};

export const DEFAULT_TEMPLATES: AlertTemplate[] = [
  {
    id: "tpl-obsidian-island",
    name: "Obsidian Dynamic Island",
    pictureId: "mascot-spark",
    elements: { ...DEFAULT_ELEMENTS, islandTheme: "obsidian-island", accentColor: "#6366f1" },
  },
  {
    id: "tpl-urgent-crimson",
    name: "Urgent 3D Pulse",
    pictureId: "focus-fire",
    elements: {
      ...DEFAULT_ELEMENTS,
      islandTheme: "midnight-neon",
      motionStyle: "3d-tilt",
      accentColor: "#f43f5e",
    },
  },
  {
    id: "tpl-zen-aurora",
    name: "Aurora Wellness",
    pictureId: "wellness-zen",
    elements: {
      ...DEFAULT_ELEMENTS,
      islandTheme: "aurora-glow",
      showPriorityTag: false,
      accentColor: "#10b981",
    },
  },
];

let dbInstance: Database | null = null;

async function getDb(): Promise<Database | null> {
  if (dbInstance) return dbInstance;
  try {
    dbInstance = await Database.load("sqlite:pic_reminder.db");
    await dbInstance.execute(`
      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        trigger_at TEXT NOT NULL,
        status TEXT NOT NULL
      );
    `);
    await dbInstance.execute(`
      CREATE TABLE IF NOT EXISTS kv_store (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
    return dbInstance;
  } catch {
    return null;
  }
}

const LS_REMINDERS = "pic_reminder_items_v1";
const LS_SETTINGS = "pic_reminder_settings_v1";
const LS_TEMPLATES = "pic_reminder_templates_v1";

export async function loadReminders(): Promise<Reminder[]> {
  const db = await getDb();
  if (db) {
    const rows = await db.select<{ payload: string }[]>(
      "SELECT payload FROM reminders ORDER BY trigger_at ASC"
    );
    return rows.map((r) => JSON.parse(r.payload) as Reminder);
  }
  const raw = localStorage.getItem(LS_REMINDERS);
  return raw ? (JSON.parse(raw) as Reminder[]) : [];
}

export async function saveReminder(reminder: Reminder): Promise<void> {
  const db = await getDb();
  if (db) {
    await db.execute(
      `INSERT OR REPLACE INTO reminders (id, payload, trigger_at, status) VALUES ($1, $2, $3, $4)`,
      [
        reminder.id,
        JSON.stringify(reminder),
        reminder.triggerAt,
        reminder.status,
      ]
    );
  }
  const all = await loadReminders();
  const next = all.some((r) => r.id === reminder.id)
    ? all.map((r) => (r.id === reminder.id ? reminder : r))
    : [...all, reminder];
  try {
    localStorage.setItem(LS_REMINDERS, JSON.stringify(next));
  } catch {
    // ignore localStorage quota errors when SQLite is active
  }
}

export async function deleteReminderById(id: string): Promise<void> {
  const db = await getDb();
  if (db) {
    await db.execute("DELETE FROM reminders WHERE id = $1", [id]);
  }
  const raw = localStorage.getItem(LS_REMINDERS);
  if (raw) {
    const next = (JSON.parse(raw) as Reminder[]).filter((r) => r.id !== id);
    localStorage.setItem(LS_REMINDERS, JSON.stringify(next));
  }
}

function mergeSettings(raw: Partial<ProSettings>): ProSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    defaultElements: {
      ...DEFAULT_ELEMENTS,
      ...(raw.defaultElements ?? {}),
    },
    widgetWallpaper: {
      ...DEFAULT_SETTINGS.widgetWallpaper,
      ...(raw.widgetWallpaper ?? {}),
    },
  };
}

export async function loadSettings(): Promise<ProSettings> {
  const db = await getDb();
  if (db) {
    const rows = await db.select<{ value: string }[]>(
      "SELECT value FROM kv_store WHERE key = 'settings'"
    );
    if (rows.length > 0) {
      return mergeSettings(JSON.parse(rows[0].value));
    }
  }
  const raw = localStorage.getItem(LS_SETTINGS);
  return raw ? mergeSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: ProSettings): Promise<void> {
  const db = await getDb();
  const serialized = JSON.stringify(settings);
  if (db) {
    await db.execute(
      "INSERT OR REPLACE INTO kv_store (key, value) VALUES ('settings', $1)",
      [serialized]
    );
  }
  try {
    localStorage.setItem(LS_SETTINGS, serialized);
  } catch {
    // ignore localStorage quota errors when SQLite is active
  }
}

export async function loadTemplates(): Promise<AlertTemplate[]> {
  const db = await getDb();
  if (db) {
    const rows = await db.select<{ value: string }[]>(
      "SELECT value FROM kv_store WHERE key = 'templates'"
    );
    if (rows.length > 0) {
      return JSON.parse(rows[0].value) as AlertTemplate[];
    }
  }
  const raw = localStorage.getItem(LS_TEMPLATES);
  return raw ? (JSON.parse(raw) as AlertTemplate[]) : DEFAULT_TEMPLATES;
}

export async function saveTemplates(templates: AlertTemplate[]): Promise<void> {
  const db = await getDb();
  const serialized = JSON.stringify(templates);
  if (db) {
    await db.execute(
      "INSERT OR REPLACE INTO kv_store (key, value) VALUES ('templates', $1)",
      [serialized]
    );
  }
  localStorage.setItem(LS_TEMPLATES, serialized);
}
