"use client";

import { useEffect, useRef, useState, type ReactNode, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

// Measure the actual panel start, including wrapped titles and action buttons.
// Do not measure on scroll: scrolling the metadata must not resize the diagram.
export function useActivityViewportHeight(ready = true) {
  const [element, ref] = useState<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number | undefined>();
  useEffect(() => {
    if (!ready || !element) return;
    const measure = () => {
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      const top = element.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(300, Math.floor(viewport - top - 16)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (element.parentElement) observer.observe(element.parentElement);
    const previous = element.previousElementSibling;
    if (previous) observer.observe(previous);
    const header = document.querySelector(".ab3-app-header, main > header");
    if (header) observer.observe(header);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [ready, element]);
  return { ref, height };
}

const control = "inline-flex h-7 items-center justify-center rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-[#0d2140] hover:bg-slate-100";
export const previewTransform = "[transform:translate(var(--preview-x,0px),var(--preview-y,0px))_scale(var(--preview-zoom,1))]";
export const fittedImageClass = previewTransform + " block h-full w-full min-h-0 min-w-0 rounded object-contain";
export const fittedPdfClass = previewTransform + " block h-full w-full min-h-0 min-w-0 rounded border border-slate-200 bg-white";
export function fitPdfUrl(url: string) {
  const [base, fragment = ""] = url.split("#", 2);
  const params = new URLSearchParams(fragment);
  params.delete("zoom");
  params.set("view", "Fit");
  params.set("toolbar", "0");
  params.set("navpanes", "0");
  return `${base}#${params.toString()}`;
}

// Keep the same mounted media when expanding or returning, preserving playback.
export default function ViewportActivityPreview({ children, controls, title }: { children: ReactNode; controls?: ReactNode; title: string }) {
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  function fit() { setZoom(100); setOffset({ x: 0, y: 0 }); setPan(false); drag.current = null; setDragging(false); }
  function clampOffset(x: number, y: number, scale: number) {
    const rect = mediaRef.current?.getBoundingClientRect();
    const limitX = (rect?.width ?? 0) * Math.max(0, scale / 100 - 1) / 2;
    const limitY = (rect?.height ?? 0) * Math.max(0, scale / 100 - 1) / 2;
    return { x: Math.max(-limitX, Math.min(limitX, x)), y: Math.max(-limitY, Math.min(limitY, y)) };
  }
  function changeZoom(delta: number) {
    const next = Math.max(50, Math.min(300, zoom + delta));
    setZoom(next); setOffset(clampOffset(offset.x, offset.y, next));
  }
  function startPan(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pan || !event.isPrimary || event.button !== 0 || (event.target as Element).closest('button,select,input,a, label')) return;
    event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y }; setDragging(true);
  }
  function movePan(event: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current; if (!d || d.id !== event.pointerId) return;
    setOffset(clampOffset(d.ox + event.clientX - d.x, d.oy + event.clientY - d.y, zoom));
  }
  function endPan(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null; setDragging(false);
  }
  useEffect(() => { setOffset({x: 0, y: 0}); drag.current = null; setDragging(false); }, [expanded]);
  useEffect(() => {
    const element = mediaRef.current; if (!element) return;
    const observer = new ResizeObserver(() => {
      const rect = element.getBoundingClientRect();
      const x = rect.width * Math.max(0, zoom / 100 - 1) / 2;
      const y = rect.height * Math.max(0, zoom / 100 - 1) / 2;
      setOffset(previous => ({ x: Math.max(-x, Math.min(x, previous.x)), y: Math.max(-y, Math.min(y, previous.y)) }));
    });
    observer.observe(element); return () => observer.disconnect();
  }, [zoom]);
  const expandButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
      if (event.key === "Tab") {
        const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), iframe, a[href], [tabindex="0"]') ?? []);
        const first = items[0], last = items[items.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", escape);
      expandButton.current?.focus();
    };
  }, [expanded]);
  return <div className="flex min-h-0 w-full flex-1 flex-col">
    <div ref={dialogRef} role={expanded ? "dialog" : undefined} aria-label={expanded ? title : undefined} aria-modal={expanded || undefined} className={expanded ? "fixed inset-0 z-[100] flex h-[100dvh] min-h-0 w-full flex-col gap-2 bg-white p-2 sm:p-4" : "flex min-h-0 w-full flex-1 flex-col gap-2"}>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        {expanded && <span className="mr-auto min-w-0 break-words text-sm font-semibold text-[#0d2140]">{title}</span>}
        <button type="button" className={`${control} min-w-7 disabled:opacity-40`} disabled={zoom <= 50} onClick={() => changeZoom(-10)} aria-label="Zoom out" title="Zoom out 10%">−</button>
        <button type="button" className={`${control} min-w-7 disabled:opacity-40`} disabled={zoom >= 300} onClick={() => changeZoom(10)} aria-label="Zoom in" title="Zoom in 10%">+</button>
        <button type="button" className={`${control} inline-flex items-center justify-center ${pan ? "!border-[#0d2140] !bg-[#0d2140] !text-white" : ""}`} aria-label="Pan" aria-pressed={pan} title="Pan: drag the zoomed activity" onClick={() => { drag.current = null; setDragging(false); setPan(v => !v); }}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 13V5a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v9a7 7 0 0 1-7 7h-1c-2 0-4-1-5-3l-4-6a2 2 0 0 1 3-2l2 2Z"/></svg></button>
        <button type="button" className={control} onClick={fit} title="Restore automatic fit and reset pan">Fit</button>
        {expanded ? <button type="button" ref={closeButton} className={control} onClick={() => setExpanded(false)}>Close full screen</button> : <button type="button" ref={expandButton} className={control} onClick={() => setExpanded(true)}>Full Screen</button>}
      </div>
      {controls && <div className="max-h-[25dvh] shrink-0 overflow-y-auto">{controls}</div>}
      <div ref={mediaRef} className={`relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1 text-center text-slate-500 ${pan ? "select-none [&_iframe]:pointer-events-none" : ""}`} style={{ "--preview-x": `${offset.x}px`, "--preview-y": `${offset.y}px`, "--preview-zoom": zoom / 100, cursor: pan ? dragging ? "grabbing" : "grab" : undefined, touchAction: pan ? "none" : undefined } as CSSProperties} onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan} onLostPointerCapture={endPan} onDragStart={e => e.preventDefault()}>{children}</div>
    </div>
  </div>;
}
