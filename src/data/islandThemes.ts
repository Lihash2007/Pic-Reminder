import { IslandTheme } from "../types/reminder";

export interface ThemeStyle {
  id: IslandTheme;
  name: string;
  description: string;
  containerClass: string;
  innerBorder: string;
  textPrimary: string;
  textSecondary: string;
  pillBg: string;
}

export const ISLAND_THEMES: Record<IslandTheme, ThemeStyle> = {
  "obsidian-island": {
    id: "obsidian-island",
    name: "Obsidian Island",
    description: "Apple Dynamic Island pure black capsule with crisp rim light",
    containerClass: "bg-[#050507]/95 backdrop-blur-2xl",
    innerBorder: "border-white/15",
    textPrimary: "text-white",
    textSecondary: "text-zinc-400",
    pillBg: "bg-white/10",
  },
  "frosted-glass": {
    id: "frosted-glass",
    name: "Frosted Glass",
    description: "Translucent macOS-style smoked glass",
    containerClass: "bg-slate-900/75 backdrop-blur-3xl",
    innerBorder: "border-white/25",
    textPrimary: "text-white",
    textSecondary: "text-slate-300",
    pillBg: "bg-white/15",
  },
  "midnight-neon": {
    id: "midnight-neon",
    name: "Midnight Neon",
    description: "Deep space indigo with electric edge glow",
    containerClass: "bg-[#07091a]/95 backdrop-blur-2xl",
    innerBorder: "border-indigo-400/40",
    textPrimary: "text-indigo-50",
    textSecondary: "text-indigo-300/80",
    pillBg: "bg-indigo-500/20",
  },
  "aurora-glow": {
    id: "aurora-glow",
    name: "Aurora Gradient",
    description: "Rich emerald-to-violet northern lights glass",
    containerClass:
      "bg-gradient-to-br from-[#06181a]/95 via-[#0d1224]/95 to-[#1a0b24]/95 backdrop-blur-2xl",
    innerBorder: "border-emerald-400/30",
    textPrimary: "text-white",
    textSecondary: "text-emerald-200/75",
    pillBg: "bg-emerald-400/15",
  },
  "cyber-amber": {
    id: "cyber-amber",
    name: "Cyber Amber",
    description: "High-contrast obsidian & warm gold instrumentation",
    containerClass: "bg-[#0b0906]/95 backdrop-blur-2xl",
    innerBorder: "border-amber-400/40",
    textPrimary: "text-amber-50",
    textSecondary: "text-amber-200/75",
    pillBg: "bg-amber-500/20",
  },
  "warm-minimal": {
    id: "warm-minimal",
    name: "Ceramic Light",
    description: "Clean Apple-inspired light frosted ceramic",
    containerClass: "bg-white/90 backdrop-blur-2xl",
    innerBorder: "border-black/10",
    textPrimary: "text-zinc-900",
    textSecondary: "text-zinc-500",
    pillBg: "bg-black/5",
  },
};
