"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useT } from "@/lib/i18n";
/**
 * Uber-style live-trip layout for phones: the map fills the screen under the top bar and the trip
 * details sit in a bottom sheet that can be dragged (or tapped) between "peek" and "expanded".
 * On large screens it falls back to the normal stacked layout.
 */
export function MapSheet({ map, children, peek = 300 }: { map: (paddingBottom: number) => ReactNode; children: ReactNode; peek?: number }) {
  const { t } = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState(560);
  const [expanded, setExpanded] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ y: number; offset: number; moved: boolean } | null>(null);

  useEffect(() => {
    const measure = () => {
      const top = wrap.current?.getBoundingClientRect().top ?? 0;
      const nav = window.innerWidth >= 1024 ? 0 : 72;
      setArea(Math.max(380, Math.round(window.innerHeight - top - nav)));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const peekH = Math.min(peek, Math.round(area * 0.62));
  const fullH = Math.round(area * 0.9);
  const collapsedOffset = fullH - peekH;
  const offset = drag ?? (expanded ? 0 : collapsedOffset);

  const onDown = (e: React.PointerEvent) => {
    start.current = { y: e.clientY, offset: expanded ? 0 : collapsedOffset, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    const dy = e.clientY - s.y;
    if (Math.abs(dy) > 4) s.moved = true;
    setDrag(Math.max(0, Math.min(collapsedOffset, s.offset + dy)));
  };
  const onUp = () => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) setExpanded((v) => !v);
    else if (drag != null) setExpanded(drag < collapsedOffset / 2);
    setDrag(null);
  };

  return (
    <>
      {/* Phones: map + draggable sheet */}
      <div ref={wrap} className="relative -mx-4 overflow-hidden lg:mx-0 lg:rounded-3xl" style={{ height: area }}>
        <div className="absolute inset-0">{map(peekH)}</div>
        <section
          ref={sheet}
          aria-label={t("Trip details")}
          className="absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-[28px] bg-surface shadow-[0_-8px_30px_rgba(11,30,91,.16)]"
          style={{ height: fullH, transform: `translateY(${offset}px)`, transition: drag == null ? "transform .28s cubic-bezier(.2,.8,.2,1)" : "none" }}
        >
          <div
            role="button"
            tabIndex={0}
            aria-expanded={expanded}
            aria-label={expanded ? t("Collapse trip details") : t("Expand trip details")}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setExpanded((v) => !v);
              }
            }}
            className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center"
          >
            <span className="h-1.5 w-11 rounded-full bg-slate-300" />
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-6" style={{ touchAction: expanded ? "pan-y" : "none" }}>
            {children}
          </div>
        </section>
      </div>

    </>
  );
}
