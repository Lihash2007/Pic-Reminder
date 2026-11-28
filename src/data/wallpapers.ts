export interface WallpaperPreset {
  id: string;
  name: string;
  subtitle: string;
  gradientCss: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: "wp-nebula",
    name: "Deep Nebula",
    subtitle: "Violet & cobalt liquid glow",
    gradientCss:
      "radial-gradient(circle at 20% 20%, #4f46e5 0%, transparent 55%), radial-gradient(circle at 80% 80%, #0ea5e9 0%, transparent 55%), linear-gradient(135deg, #07070c 0%, #111827 100%)",
  },
  {
    id: "wp-emerald",
    name: "Forest Canopy",
    subtitle: "Emerald mist & obsidian depth",
    gradientCss:
      "radial-gradient(circle at 30% 20%, #059669 0%, transparent 55%), radial-gradient(circle at 85% 75%, #0d9488 0%, transparent 50%), linear-gradient(160deg, #040b09 0%, #091512 100%)",
  },
  {
    id: "wp-crimson",
    name: "Solar Ember",
    subtitle: "Warm amber & rose horizon",
    gradientCss:
      "radial-gradient(circle at 75% 20%, #f43f5e 0%, transparent 50%), radial-gradient(circle at 20% 85%, #d97706 0%, transparent 55%), linear-gradient(135deg, #0d0709 0%, #1c1014 100%)",
  },
  {
    id: "wp-obsidian",
    name: "Pure Obsidian",
    subtitle: "Stealth Apple Dynamic Island",
    gradientCss:
      "radial-gradient(circle at 50% 0%, rgba(255,255,255,0.08) 0%, transparent 50%), linear-gradient(180deg, #050507 0%, #0b0b10 100%)",
  },
];
