"use client";

import { useEffect, useState } from "react";
import { cn, todayISO } from "@/lib/format";

/** Decoración de temporada: visible sólo del 18/12/2026 al 01/01/2027 (hora de la Ciudad de México). */
const FROM = "2026-12-18";
const TO = "2027-01-01";

function useSeason() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const check = () => {
      const t = todayISO();
      setOn(t >= FROM && t <= TO);
    };
    check();
    const iv = window.setInterval(check, 60_000);
    return () => window.clearInterval(iv);
  }, []);
  return on;
}

const COLORS = ["#d64545", "#e8b931", "#2f8f5b", "#3b7fd1"];

/** Guirnalda fina con focos que titilan, bajo la barra superior. */
export function FestiveGarland() {
  const on = useSeason();
  if (!on) return null;
  const bulbs = Array.from({ length: 48 }, (_, i) => i);
  return (
    <div className="no-print pointer-events-none relative h-[14px] shrink-0 overflow-hidden" aria-hidden>
      <style>{`
        @keyframes apsara-twinkle { 0%,100% { opacity: .95; transform: scale(1) } 50% { opacity: .45; transform: scale(.85) } }
        @media (prefers-reduced-motion: reduce) { .apsara-bulb { animation: none !important } }
      `}</style>
      <svg className="absolute inset-x-0 top-0 h-[14px] w-full" preserveAspectRatio="none" viewBox="0 0 480 14">
        <path d="M0 2 Q 10 9 20 2 T 40 2 T 60 2 T 80 2 T 100 2 T 120 2 T 140 2 T 160 2 T 180 2 T 200 2 T 220 2 T 240 2 T 260 2 T 280 2 T 300 2 T 320 2 T 340 2 T 360 2 T 380 2 T 400 2 T 420 2 T 440 2 T 460 2 T 480 2" fill="none" stroke="#2f5d3a" strokeOpacity=".35" strokeWidth="1" />
      </svg>
      <div className="absolute inset-x-0 top-[3px] flex justify-around">
        {bulbs.map((i) => (
          <span
            key={i}
            className="apsara-bulb block h-[7px] w-[5px] rounded-full"
            style={{ background: COLORS[i % COLORS.length], boxShadow: `0 0 5px ${COLORS[i % COLORS.length]}`, animation: `apsara-twinkle ${1.6 + (i % 5) * 0.35}s ease-in-out ${(i % 7) * 0.2}s infinite` }}
          />
        ))}
      </div>
    </div>
  );
}

/** Saludo discreto junto a la fecha. */
export function FestiveGreeting() {
  const on = useSeason();
  if (!on) return null;
  return (
    <span className="hidden items-center gap-1.5 rounded-lg border border-[#e7d9b0] bg-[#fdf8ea] px-2.5 py-1 text-[12px] font-medium text-[#7a5a12] xl:inline-flex" title="Felices fiestas de parte del equipo">
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 2l1.2 2.6L16 5l-2 1.9.5 2.8L12 8.4 9.5 9.7 10 6.9 8 5l2.8-.4z" fill="#e8b931" />
        <path d="M12 8l5 6h-2.5l3.5 4.5H6l3.5-4.5H7z" fill="#2f8f5b" />
        <rect x="11" y="18.5" width="2" height="3" rx=".5" fill="#8a5a2b" />
        <circle cx="10" cy="14.5" r=".9" fill="#d64545" />
        <circle cx="14" cy="16.5" r=".9" fill="#3b7fd1" />
      </svg>
      Felices fiestas
    </span>
  );
}

/** Barra lateral: guirnalda bajo el logotipo y nieve suave sobre el fondo oscuro. */
export function FestiveSidebar({ collapsed }: { collapsed?: boolean }) {
  const on = useSeason();
  if (!on) return null;
  const flakes = Array.from({ length: collapsed ? 8 : 18 }, (_, i) => i);
  const bulbs = Array.from({ length: collapsed ? 5 : 14 }, (_, i) => i);
  return (
    <>
      <style>{`
        @keyframes apsara-snow { 0% { transform: translateY(-10px); opacity: 0 } 10% { opacity: .8 } 100% { transform: translateY(100vh); opacity: 0 } }
        @keyframes apsara-twinkle { 0%,100% { opacity: .95; transform: scale(1) } 50% { opacity: .45; transform: scale(.85) } }
        @media (prefers-reduced-motion: reduce) { .apsara-flake, .apsara-bulb { animation: none !important } .apsara-flake { display: none } }
      `}</style>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {flakes.map((i) => (
          <span
            key={i}
            className="apsara-flake absolute top-0 block rounded-full bg-white"
            style={{ left: `${(i * 53) % 100}%`, width: 2 + (i % 3), height: 2 + (i % 3), opacity: 0, animation: `apsara-snow ${9 + (i % 6) * 2}s linear ${(i * 1.3) % 9}s infinite` }}
          />
        ))}
      </div>
      <div className={cn("pointer-events-none relative mb-2 flex h-[12px] shrink-0 justify-around", collapsed ? "mx-2" : "mx-4")} aria-hidden>
        <svg className="absolute inset-x-0 top-0 h-[12px] w-full" preserveAspectRatio="none" viewBox="0 0 100 12">
          <path d="M0 1 Q 12.5 9 25 1 T 50 1 T 75 1 T 100 1" fill="none" stroke="#ffffff" strokeOpacity=".25" strokeWidth=".8" />
        </svg>
        {bulbs.map((i) => (
          <span
            key={i}
            className="apsara-bulb relative mt-[3px] block h-[6px] w-[4px] rounded-full"
            style={{ background: COLORS[i % COLORS.length], boxShadow: `0 0 6px ${COLORS[i % COLORS.length]}`, animation: `apsara-twinkle ${1.5 + (i % 4) * 0.4}s ease-in-out ${(i % 5) * 0.25}s infinite` }}
          />
        ))}
      </div>
    </>
  );
}
