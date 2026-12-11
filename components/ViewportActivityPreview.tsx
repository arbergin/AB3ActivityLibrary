"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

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

const control = "rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-[#0d2140] hover:bg-slate-100";
export const fittedImageClass = "block h-full w-full min-h-0 min-w-0 rounded object-contain";
export const fittedPdfClass = "block h-full w-full min-h-0 min-w-0 rounded border border-slate-200 bg-white";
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
        <button type="button" className={control} onClick={() => setExpanded(false)} title="Restore automatic fit in the activity page">Fit</button>
        {expanded ? <button type="button" ref={closeButton} className={control} onClick={() => setExpanded(false)}>Close full screen</button> : <button type="button" ref={expandButton} className={control} onClick={() => setExpanded(true)}>Full Screen</button>}
      </div>
      {controls && <div className="max-h-[25dvh] shrink-0 overflow-y-auto">{controls}</div>}
      <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1 text-center text-slate-500">{children}</div>
    </div>
  </div>;
}
