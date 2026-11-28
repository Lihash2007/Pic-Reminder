import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Reminder } from "../types/reminder";

interface Props {
  reminders: Reminder[];
  selectedDate: string | null; // YYYY-MM-DD or null for "All"
  onSelectDate: (isoDate: string | null) => void;
  compact?: boolean;
}

export function toDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const SmartCalendar: React.FC<Props> = ({
  reminders,
  selectedDate,
  onSelectDate,
  compact = false,
}) => {
  const [viewDate, setViewDate] = useState(() => new Date());
  const todayKey = toDateKey(new Date());

  const countsByDay = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of reminders) {
      if (r.status === "completed") continue;
      const key = toDateKey(new Date(r.triggerAt));
      map[key] = (map[key] ?? 0) + 1;
    }
    return map;
  }, [reminders]);

  if (compact) {
    // Smart 7-day strip starting from today (or viewDate)
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      return d;
    });

    return (
      <div className="px-2.5 py-2 border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="flex items-center justify-between gap-1">
          {days.map((d) => {
            const key = toDateKey(d);
            const count = countsByDay[key] ?? 0;
            const isSelected = selectedDate === key;
            const isToday = key === todayKey;
            return (
              <button
                key={key}
                onClick={() => onSelectDate(isSelected ? null : key)}
                className={`flex-1 flex flex-col items-center py-1 rounded-xl transition cursor-pointer ${
                  isSelected
                    ? "bg-indigo-500 text-white shadow-md"
                    : isToday
                    ? "bg-white/15 text-white"
                    : "hover:bg-white/10 text-zinc-300"
                }`}
                title={`${d.toLocaleDateString()} (${count} reminders)`}
              >
                <span className="text-[9px] uppercase opacity-75">
                  {d.toLocaleDateString(undefined, { weekday: "narrow" })}
                </span>
                <span className="text-[11px] font-semibold leading-tight">
                  {d.getDate()}
                </span>
                <span
                  className={`w-1 h-1 rounded-full mt-0.5 ${
                    count > 0
                      ? isSelected
                        ? "bg-white"
                        : "bg-indigo-400"
                      : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Full Monthly Calendar Grid
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (Date | null)[] = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];

  return (
    <div className="p-5 rounded-3xl bg-[#0e0e14] border border-white/10">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white">
          {viewDate.toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          })}
        </h3>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSelectDate(todayKey)}
            className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 text-[11px] text-zinc-200 cursor-pointer"
          >
            Today
          </button>
          <button
            onClick={() => setViewDate(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-zinc-300 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-zinc-300 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-zinc-500 mb-2">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="font-medium py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((d, idx) => {
          if (!d) return <div key={`empty-${idx}`} />;
          const key = toDateKey(d);
          const count = countsByDay[key] ?? 0;
          const isSelected = selectedDate === key;
          const isToday = key === todayKey;

          return (
            <button
              key={key}
              onClick={() => onSelectDate(key)}
              className={`relative h-12 rounded-2xl border flex flex-col items-center justify-center transition cursor-pointer ${
                isSelected
                  ? "bg-indigo-500 border-indigo-400 text-white shadow-lg"
                  : isToday
                  ? "bg-white/10 border-indigo-400/50 text-white"
                  : "bg-white/[0.02] border-white/5 hover:border-white/20 text-zinc-300"
              }`}
            >
              <span className="text-xs font-semibold">{d.getDate()}</span>
              {count > 0 && (
                <span
                  className={`mt-0.5 px-1.5 rounded-full text-[9px] font-bold ${
                    isSelected
                      ? "bg-white/25 text-white"
                      : "bg-indigo-500/25 text-indigo-300"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
