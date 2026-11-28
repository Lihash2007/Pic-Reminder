import { BuiltInPicture } from "../types/reminder";

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const BUILT_IN_PICTURES: BuiltInPicture[] = [
  {
    id: "mascot-spark",
    name: "Obsidian Bell",
    category: "mascot",
    emoji: "",
    bgGradient: "from-violet-500 to-indigo-600",
    svgDataUrl: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#312e81"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
        <linearGradient id="bell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#c4b5fd"/>
          <stop offset="55%" stop-color="#818cf8"/>
          <stop offset="100%" stop-color="#4f46e5"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#bg1)"/>
      <circle cx="60" cy="60" r="46" fill="none" stroke="#818cf8" stroke-opacity="0.3" stroke-width="1.5"/>
      <path d="M60 24c-14 0-24 11-24 25v14l-7 10v4h62v-4l-7-10V49c0-14-10-25-24-25z" fill="url(#bell)"/>
      <path d="M46 48c0-9 6-16 14-18" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
      <circle cx="60" cy="84" r="7" fill="#e0e7ff"/>
      <circle cx="84" cy="34" r="6" fill="#38bdf8"/>
    </svg>`),
  },
  {
    id: "focus-rocket",
    name: "Orbital Prism",
    category: "focus",
    emoji: "",
    bgGradient: "from-sky-500 to-blue-600",
    svgDataUrl: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0c4a6e"/>
          <stop offset="100%" stop-color="#090d16"/>
        </linearGradient>
        <linearGradient id="prism" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7dd3fc"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#bg2)"/>
      <ellipse cx="60" cy="60" rx="42" ry="18" transform="rotate(-28 60 60)" fill="none" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="2"/>
      <polygon points="60,24 88,76 60,92 32,76" fill="url(#prism)"/>
      <polygon points="60,24 88,76 60,92" fill="#0369a1" fill-opacity="0.45"/>
      <polygon points="60,24 60,92 32,76" fill="#bae6fd" fill-opacity="0.25"/>
    </svg>`),
  },
  {
    id: "wellness-water",
    name: "Crystal Drop",
    category: "wellness",
    emoji: "",
    bgGradient: "from-cyan-400 to-teal-500",
    svgDataUrl: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#134e4a"/>
          <stop offset="100%" stop-color="#090d14"/>
        </linearGradient>
        <linearGradient id="drop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#67e8f9"/>
          <stop offset="100%" stop-color="#0d9488"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#bg3)"/>
      <path d="M60 22C60 22 34 52 34 70a26 26 0 0 0 52 0c0-18-26-48-26-48z" fill="url(#drop)"/>
      <path d="M47 68a13 13 0 0 0 13 13" fill="none" stroke="#ffffff" stroke-opacity="0.6" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: "work-calendar",
    name: "Chrono Dial",
    category: "work",
    emoji: "",
    bgGradient: "from-amber-500 to-orange-600",
    svgDataUrl: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg4" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#451a03"/>
          <stop offset="100%" stop-color="#0c0a09"/>
        </linearGradient>
        <linearGradient id="dial" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde68a"/>
          <stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#bg4)"/>
      <circle cx="60" cy="60" r="34" fill="none" stroke="url(#dial)" stroke-width="5"/>
      <circle cx="60" cy="60" r="24" fill="#fbbf24" fill-opacity="0.12"/>
      <path d="M60 40v22l14 9" fill="none" stroke="#fef3c7" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="60" cy="60" r="4" fill="#f59e0b"/>
    </svg>`),
  },
  {
    id: "focus-fire",
    name: "Ember Core",
    category: "focus",
    emoji: "",
    bgGradient: "from-rose-500 to-pink-600",
    svgDataUrl: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg5" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4c0519"/>
          <stop offset="100%" stop-color="#09090b"/>
        </linearGradient>
        <linearGradient id="ember" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fda4af"/>
          <stop offset="50%" stop-color="#f43f5e"/>
          <stop offset="100%" stop-color="#9f1239"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#bg5)"/>
      <path d="M62 22c4 14-10 21-10 34 0 8 6 14 14 14 7 0 12-5 13-12 7 7 10 15 10 23 0 15-13 27-29 27S31 96 31 80c0-18 14-31 31-58z" fill="url(#ember)"/>
      <circle cx="60" cy="78" r="10" fill="#ffe4e6" fill-opacity="0.75"/>
    </svg>`),
  },
  {
    id: "wellness-zen",
    name: "Lotus Sphere",
    category: "wellness",
    emoji: "",
    bgGradient: "from-emerald-500 to-green-600",
    svgDataUrl: svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg6" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#064e3b"/>
          <stop offset="100%" stop-color="#090d0b"/>
        </linearGradient>
        <linearGradient id="lotus" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#6ee7b7"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#bg6)"/>
      <circle cx="60" cy="60" r="32" fill="url(#lotus)" fill-opacity="0.22" stroke="#34d399" stroke-width="2"/>
      <polygon points="60,28 84,60 60,92 36,60" fill="url(#lotus)" fill-opacity="0.85"/>
      <circle cx="60" cy="60" r="9" fill="#ecfdf5"/>
    </svg>`),
  },
];

export function resolvePictureSrc(
  pictureId: string,
  customPictureDataUrl?: string
): string {
  if (customPictureDataUrl) return customPictureDataUrl;
  const found = BUILT_IN_PICTURES.find((p) => p.id === pictureId);
  return found ? found.svgDataUrl : BUILT_IN_PICTURES[0].svgDataUrl;
}
