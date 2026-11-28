import React from "react";
import { HangingTreeStyle } from "../types/reminder";

interface Props {
  styleType: HangingTreeStyle;
  accentColor: string;
}

export const TreeBranchHeader: React.FC<Props> = ({
  styleType,
  accentColor,
}) => {
  if (styleType === "island-cord") {
    return (
      <div className="flex flex-col items-center pointer-events-none">
        <div className="w-24 h-1.5 rounded-full bg-zinc-800 border border-white/20 shadow-md" />
        <div
          className="w-0.5 h-6"
          style={{
            background: `linear-gradient(to bottom, ${accentColor}, rgba(255,255,255,0.45))`,
          }}
        />
      </div>
    );
  }

  return (
    <div className="relative w-full flex flex-col items-center pointer-events-none select-none">
      {/* Living Tree Canopy with Swaying Leaves & Firefly Sparks */}
      <svg
        width="360"
        height="48"
        viewBox="0 0 360 48"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id="branchGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#27272a" />
            <stop offset="45%" stopColor="#52525b" />
            <stop offset="100%" stopColor="#18181b" />
          </linearGradient>
          <linearGradient id="leafGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={accentColor} />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>

        {styleType === "bonsai-bough" ? (
          <>
            <path
              d="M12 18 C 90 4, 175 26, 250 14 C 295 7, 330 14, 350 10"
              fill="none"
              stroke="url(#branchGrad)"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M115 13 C 130 4, 150 4, 162 12"
              fill="none"
              stroke="#3f3f46"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <ellipse
              cx="145"
              cy="6"
              rx="9"
              ry="4"
              fill="url(#leafGrad)"
              className="animate-leaf-sway"
            />
            <ellipse
              cx="268"
              cy="10"
              rx="10"
              ry="4.5"
              fill="url(#leafGrad)"
              className="animate-leaf-sway"
            />
          </>
        ) : (
          <>
            <path
              d="M10 14 Q 110 28, 180 18 T 350 16"
              fill="none"
              stroke="url(#branchGrad)"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M95 19 Q 115 6, 138 9"
              fill="none"
              stroke="#3f3f46"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M235 18 Q 255 5, 282 8"
              fill="none"
              stroke="#3f3f46"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M136 9 C 146 2, 156 5, 152 13 C 145 14, 138 12, 136 9 Z"
              fill="url(#leafGrad)"
              className="animate-leaf-sway"
            />
            <path
              d="M280 8 C 290 1, 300 5, 296 12 C 288 14, 282 11, 280 8 Z"
              fill="url(#leafGrad)"
              className="animate-leaf-sway"
            />
          </>
        )}

        {/* Glowing Firefly Sparks */}
        <circle
          cx="118"
          cy="12"
          r="2.2"
          fill="#fde68a"
          className="animate-firefly"
        />
        <circle
          cx="248"
          cy="10"
          r="2"
          fill={accentColor}
          className="animate-firefly"
          style={{ animationDelay: "1.1s" }}
        />

        {/* Hanging Anchor Knot & Glowing Silk Thread */}
        <circle cx="180" cy="18" r="4.5" fill={accentColor} />
        <line
          x1="180"
          y1="21"
          x2="180"
          y2="48"
          stroke={accentColor}
          strokeOpacity="0.65"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
};
