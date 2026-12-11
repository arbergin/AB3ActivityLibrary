"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { toPng } from "html-to-image";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent,
  ReactNode,
  WheelEvent,
} from "react";
import ShapeStripePattern from "@/components/ShapeStripePattern";
import { fillStripedShape } from "@/lib/shapeStripeFill";
import ActivityMetadataForm from "@/components/ActivityMetadataForm";
import { SCREENSHOT_DRAFT_KEY, TRACE_REFERENCE_KEY } from "@/lib/screenshotDraft";
import { defaultTraceReference, prepareTraceImage, type TraceReference } from "@/lib/traceReference";
import type { Activity, ActivityCreatorState } from "@/types/activity";

type ToolType =
  | "team1"
  | "team2"
  | "cone"
  | "ball"
  | "mannequin"
  | "miniGoal"
  | "fullGoal"
  | "textBox"
  | "line"
  | "freehand"
  | "dribble"
  | "eraser";

type ObjectToolType = Exclude<
  ToolType,
  "line" | "freehand" | "dribble" | "eraser"
>;

type PitchBackgroundType =
  | "pitchGreen"
  | "pitchGreenTilted"
  | "greenBlank"
  | "pitchWhite"
  | "pitchWhiteTilted"
  | "whiteBlank";

type PlayerDisplayMode = "number" | "name" | "both" | "none";

type PlayerShape = "circle" | "triangle" | "square" | "diamond";

type MobileToolGroup = "objects" | "draw" | "settings";

type PitchObject = {
  id: string;
  type: ObjectToolType;
  x: number;
  y: number;
  label?: string;
  playerName?: string;
  rotation: number;
  fillColor?: string;
  size?: number;
  textColor?: string;
  nameFontSize?: number;
  playerShape?: PlayerShape;
  playerDisplayModeOverride?: PlayerDisplayMode;
  textContent?: string;
  fontSize?: number;
};

type ShapeStyle = "line" | "rectangle" | "circle" | "freehand" | "dribble";
type AreaPoint = {x:number;y:number};
type AreaBox = {a:AreaPoint;b:AreaPoint};

type PitchLine = {
  id: string;
  points: { x: number; y: number }[];
  dashed: boolean;
  arrow: boolean;
  color: string;
  lineWidth: number;
  lineStyle: "standard" | "dribble" | "rectangle" | "circle";
  fillColor?: string | null;
  stripedFill?: boolean;
  isLocked?: boolean;
};

type PanState = {
  startClientX: number;
  startClientY: number;
  startPanX: number;
  startPanY: number;
};

type LineDragState = {
  lineId: string;
  mode: "whole" | "endpoint";
  endpointIndex?: number;
  startPoint: { x: number; y: number };
  originalPoints: { x: number; y: number }[];
};

type PopOutDragState = {
  startClientX: number;
  startClientY: number;
  startLeft: number;
  startTop: number;
};

type LineOptionsResizeState = {
  startClientX: number;
  startClientY: number;
  startWidth: number;
  startHeight: number;
};

type HistorySnapshot = {
  objects: PitchObject[];
  lines: PitchLine[];
  otherFrames: Pick<ActivityFrame, "id" | "objects" | "lines">[];
};

type ActivityFrame = {
  id: string;
  name: string;
  durationMs: number;
  objects: PitchObject[];
  lines: PitchLine[];
};

const ASSETS = {
  ball: "/activity-assets/soccer_ball.png",
  mannequin: "/activity-assets/mannequin.png",
  miniGoal: "/activity-assets/mini_goal.png",
  fullGoal: "/activity-assets/full_goal.png",
};

const pitchBackgrounds: {
  type: PitchBackgroundType;
  label: string;
  assetPath: string;
}[] = [
  {
    type: "pitchGreen",
    label: "Green Pitch",
    assetPath: "/activity-assets/pitch_green.png",
  },
  {
    type: "pitchGreenTilted",
    label: "Green Tilted",
    assetPath: "",
  },
  {
    type: "greenBlank",
    label: "Green Blank",
    assetPath: "/activity-assets/green_blank.png",
  },
  {
    type: "pitchWhite",
    label: "White Pitch",
    assetPath: "/activity-assets/pitch_white.png",
  },
  {
    type: "pitchWhiteTilted",
    label: "White Tilted",
    assetPath: "",
  },
  {
    type: "whiteBlank",
    label: "White Blank",
    assetPath: "/activity-assets/white_blank.png",
  },
];

const tools: { type: ToolType; label: string; shortLabel: string }[] = [
  { type: "team1", label: "Team 1", shortLabel: "T1" },
  { type: "team2", label: "Team 2", shortLabel: "T2" },
  { type: "cone", label: "Cone", shortLabel: "Cone" },
  { type: "ball", label: "Ball", shortLabel: "Ball" },
  { type: "mannequin", label: "Mannequin", shortLabel: "Man" },
  { type: "miniGoal", label: "Mini Goal", shortLabel: "Mini" },
  { type: "fullGoal", label: "Goal", shortLabel: "Goal" },
  { type: "textBox", label: "Text", shortLabel: "Text" },
  { type: "line", label: "Line", shortLabel: "Line" },
  { type: "freehand", label: "Free Draw", shortLabel: "Free" },
  { type: "dribble", label: "Dribble Line", shortLabel: "Dribble" },
  { type: "eraser", label: "Erase", shortLabel: "Erase" },
];

const objectToolTypes: ToolType[] = [
  "team1",
  "team2",
  "cone",
  "ball",
  "mannequin",
  "miniGoal",
  "fullGoal",
  "textBox",
];

const drawToolTypes: ToolType[] = ["line", "freehand", "dribble", "eraser"];

const USER_CREATOR_SETTINGS_KEY = "ab3-activity-creator-user-settings";
const PITCH_POPOUT_LAYOUT_KEY = "ab3-activity-creator-popout-layout-v1";
const LINE_OPTIONS_SIZE_KEY = "ab3-activity-creator-line-options-size-v3";
const DEFAULT_FRAME_DURATION_MS = 1500;

type PersistedCreatorUserSettings = {
  toolbarOnLeft: boolean;
  showAnimationDurations: boolean;
  addElementsToPreviousSlides: boolean;
  defaultFrameDurationMs: number;
  selectedPitchBackground: PitchBackgroundType;
  playerDisplayMode: PlayerDisplayMode;
  team1Color: string;
  team2Color: string;
  playerTextColor: string;
  team1Shape: PlayerShape;
  team2Shape: PlayerShape;
  coneColor: string;
  lineColor: string;
  lineWidth: number;
  snapToLines: boolean;
  straightGuideEnabled: boolean;
  playerDefaultSize: number;
  coneDefaultSize: number;
  mannequinDefaultSize: number;
  ballDefaultSize: number;
};

const presetColors = [
  { label: "Blue", value: "#2563eb" },
  { label: "Red", value: "#dc2626" },
  { label: "Black", value: "#111827" },
  { label: "White", value: "#ffffff" },
  { label: "Yellow", value: "#facc15" },
  { label: "Orange", value: "#f97316" },
  { label: "Green", value: "#16a34a" },
  { label: "Pink", value: "#ec4899" },
  { label: "Purple", value: "#7c3aed" },
];

function makeId() {
  return crypto.randomUUID();
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function distanceFromPointToSegment({
  point,
  start,
  end,
}: {
  point: { x: number; y: number };
  start: { x: number; y: number };
  end: { x: number; y: number };
}) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (dx === 0 && dy === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  const t = clamp(
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy),
    0,
    1,
  );

  const closest = {
    x: start.x + t * dx,
    y: start.y + t * dy,
  };

  return Math.hypot(point.x - closest.x, point.y - closest.y);
}

function getObjectDisplayName(type: ObjectToolType) {
  switch (type) {
    case "team1":
      return "Team 1 Player";
    case "team2":
      return "Team 2 Player";
    case "cone":
      return "Cone";
    case "ball":
      return "Soccer Ball";
    case "mannequin":
      return "Mannequin";
    case "miniGoal":
      return "Mini Goal";
    case "fullGoal":
      return "Goal";
    case "textBox":
      return "Text Box";
  }
}

function getSizeRange(type: ObjectToolType) {
  switch (type) {
    case "team1":
    case "team2":
      return { min: 12, max: 72 };
    case "cone":
      return { min: 8, max: 52 };
    case "ball":
      return { min: 14, max: 64 };
    case "mannequin":
      return { min: 12, max: 110 };
    case "miniGoal":
      return { min: 40, max: 140 };
    case "fullGoal":
      return { min: 70, max: 240 };
    case "textBox":
      return { min: 60, max: 280 };
  }
}

function ConeIcon({
  className = "h-7 w-7",
  color = "#f97316",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <span
      className={`relative block rounded-full border-2 border-black ${className}`}
      style={{ backgroundColor: color }}
    >
      <span className="absolute left-1/2 top-1/2 block h-[35%] w-[35%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
    </span>
  );
}

function ToolIcon({
  type,
  team1Color,
  team2Color,
  playerTextColor,
  team1Shape,
  team2Shape,
  coneColor,
  lineColor,
}: {
  type: ToolType;
  team1Color: string;
  team2Color: string;
  playerTextColor: string;
  team1Shape: PlayerShape;
  team2Shape: PlayerShape;
  coneColor: string;
  lineColor: string;
}) {
  if (type === "team1" || type === "team2") {
    const shape = type === "team1" ? team1Shape : team2Shape;

    return (
      <span
        className="flex h-7 w-7 items-center justify-center border-2 border-black text-xs font-bold text-white"
        style={{
          backgroundColor: type === "team1" ? team1Color : team2Color,
          color: playerTextColor,
          borderRadius:
            shape === "circle" ? "9999px" : shape === "square" ? "5px" : "0",
          clipPath:
            shape === "triangle"
              ? "polygon(50% 0%, 100% 100%, 0% 100%)"
              : shape === "diamond"
                ? "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
                : undefined,
        }}
      >
        {type === "team1" ? "1" : "2"}
      </span>
    );
  }

  if (type === "cone") {
    return <ConeIcon color={coneColor} />;
  }

  if (type === "ball") {
    return (
      <img
        src={ASSETS.ball}
        alt=""
        draggable={false}
        className="h-7 w-7 object-contain"
      />
    );
  }

  if (type === "mannequin") {
    return (
      <img
        src={ASSETS.mannequin}
        alt=""
        draggable={false}
        className="h-8 w-7 object-contain"
      />
    );
  }

  if (type === "miniGoal") {
    return (
      <img
        src={ASSETS.miniGoal}
        alt=""
        draggable={false}
        className="h-7 w-10 object-contain"
      />
    );
  }

  if (type === "fullGoal") {
    return (
      <img
        src={ASSETS.fullGoal}
        alt=""
        draggable={false}
        className="h-8 w-12 object-contain"
      />
    );
  }

  if (type === "textBox") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded border-2 border-slate-700 bg-white text-sm font-black text-slate-800">
        T
      </span>
    );
  }

  if (type === "line") {
    return (
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6 24L26 8"
          stroke={lineColor}
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (type === "freehand") {
    return (
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M4 20C8 8 12 26 16 15C20 4 23 24 28 11"
          stroke={lineColor}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (type === "dribble") {
    return (
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8 28L18 20L10 14L20 8L16 3"
          stroke={lineColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12 7L16 3L20 7"
          stroke={lineColor}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" aria-hidden="true">
      <path
        d="M10 22L22 10"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M18 6L26 14L15 25H7V17L18 6Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SmallTrashIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-4 w-4" fill="none" aria-hidden="true">
      <path
        d="M10 11H22"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M13 11V9H19V11"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 14V24"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M16 14V24"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M20 14V24"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M11 11L12 26H20L21 11"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M8 5H21L25 9V27H8V5Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M12 5V13H21V5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M12 22H21"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PinIcon({ pinned }: { pinned: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
      <path
        d="M11 5H21L20 12L25 17V20H17V27L15 29V20H7V17L12 12L11 5Z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={pinned ? "currentColor" : "none"}
      />
    </svg>
  );
}

function MovieCameraIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
      <rect
        x="5"
        y="10"
        width="16"
        height="13"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="2.4"
      />
      <path
        d="M21 14.5L27 11.5V21.5L21 18.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="7" r="3" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="18" cy="7" r="3" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

function FrameManagerIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="5"
        y="6"
        width="17"
        height="13"
        rx="2"
        stroke="currentColor"
        strokeWidth="2.3"
      />
      <rect
        x="10"
        y="13"
        width="17"
        height="13"
        rx="2"
        fill="white"
        stroke="currentColor"
        strokeWidth="2.3"
      />
      <path
        d="M15 18H22M15 22H20"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SizeSetting({
  label,
  value,
  min,
  max,
  onChange,
  onApply,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  onApply: () => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <label className="text-sm font-semibold text-slate-700">
        {label}: {value}px
      </label>

      <input
        type="range"
        min={min}
        max={max}
        step="1"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-3 w-full"
      />

      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>{min}px</span>
        <span>{max}px</span>
      </div>

      <button
        type="button"
        onClick={onApply}
        className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        Apply to Existing
      </button>
    </div>
  );
}

function CodedPitchBackground({
  background,
  stripeCount = 14,
  zoom = 1,
  panX = 0,
  panY = 0,
  rotationDegrees = 0,
}: {
  background: PitchBackgroundType;
  stripeCount?: number;
  zoom?: number;
  panX?: number;
  panY?: number;
  rotationDegrees?: number;
}) {
  const isTilted =
    background === "pitchGreenTilted" ||
    background === "pitchWhiteTilted";
  const isGreen =
    background === "pitchGreen" ||
    background === "pitchGreenTilted" ||
    background === "greenBlank";
  const isBlank = background === "greenBlank" || background === "whiteBlank";
  const lineColor = isGreen ? "#ffffff" : "#111827";

  // Green Blank is a bundled iOS raster background, not a generated pitch.
  // Use the exact same image in the editor and in DOM preview captures.
  if (background === "greenBlank") {
    return (
      <div className="absolute inset-0 overflow-hidden rounded-xl">
        <img
          src="/activity-assets/green_blank_ios.png"
          alt=""
          draggable={false}
          className="absolute inset-0 block h-full w-full select-none object-cover"
          style={{
            transform: `translate(${panX}px, ${panY}px) rotate(${rotationDegrees}deg) scale(${zoom})`,
            transformOrigin: "center center",
          }}
        />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden rounded-xl">
      <svg
        viewBox="0 0 100 133.333333"
        aria-label="Soccer pitch"
        className="absolute inset-0 block h-full w-full select-none"
        preserveAspectRatio="none"
        style={{
          transform: `translate(${panX}px, ${panY}px) rotate(${rotationDegrees}deg) scale(${zoom})`,
          transformOrigin: "center center",
        }}
      >
        <defs>
          <linearGradient
            id="ab3-green-pitch-gradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor="#168807" />
            <stop offset="50%" stopColor="#27c20d" />
            <stop offset="100%" stopColor="#147506" />
          </linearGradient>

          <linearGradient
            id="ab3-white-pitch-gradient"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="50%" stopColor="#f4f6f8" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
        </defs>

        <rect
          x="0"
          y="0"
          width="100"
          height="133.333333"
          fill={
            isGreen
              ? "url(#ab3-green-pitch-gradient)"
              : "url(#ab3-white-pitch-gradient)"
          }
        />

        {isGreen &&
          Array.from({ length: stripeCount }).map((_, index) => (
            <rect
              key={index}
              x="0"
              y={(index * 133.333333) / stripeCount}
              width="100"
              height={133.333333 / stripeCount}
              fill={
                index % 2 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"
              }
            />
          ))}

        {!isBlank && isTilted && (
          <>
            <g
              fill="none"
              stroke={lineColor}
              strokeWidth="0.55"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Outer touchlines: narrower at the far end, wider at the near end. */}
              <path d="M 18 7 L 82 7 L 94 127.333333 L 6 127.333333 Z" />

              {/* Halfway line and perspective center circle. */}
              <line x1="12" y1="66.666667" x2="88" y2="66.666667" />
              <ellipse cx="50" cy="66.666667" rx="9.5" ry="7.2" />

              {/* Far penalty area and goal area. */}
              <path d="M 28 7 L 72 7 L 73.5 23.5 L 26.5 23.5 Z" />
              <path d="M 39 7 L 61 7 L 61.5 14.333333 L 38.5 14.333333 Z" />

              {/* Near penalty area and goal area. */}
              <path d="M 24 108 L 76 108 L 78 127.333333 L 22 127.333333 Z" />
              <path d="M 36 120 L 64 120 L 64.5 127.333333 L 35.5 127.333333 Z" />

              {/* Perspective-flattened penalty arcs. */}
              <path d="M 43.5 23.5 C 45.8 28.1 54.2 28.1 56.5 23.5" />
              <path d="M 41.5 108 C 44 101.5 56 101.5 58.5 108" />

              {/* Corner arcs. */}
              <path d="M 20.8 7 C 20.8 8.5 19.4 9.6 17.8 9.6" />
              <path d="M 79.2 7 C 79.2 8.5 80.6 9.6 82.2 9.6" />
              <path d="M 8.8 127.333333 C 8.8 125.8 7.7 124.5 6.28 124.5" />
              <path d="M 91.2 127.333333 C 91.2 125.8 92.3 124.5 93.72 124.5" />
            </g>

            <g fill={lineColor}>
              <circle cx="50" cy="66.666667" r="0.65" />
              <circle cx="50" cy="18.666667" r="0.65" />
              <circle cx="50" cy="114.666667" r="0.65" />
            </g>
          </>
        )}

        {!isBlank && !isTilted && (
          <>
            <g
              fill="none"
              stroke={lineColor}
              strokeWidth="0.55"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="8" y="6" width="84" height="121.333333" />

              <line x1="8" y1="66.666667" x2="92" y2="66.666667" />
              <circle cx="50" cy="66.666667" r="9.5" />

              <rect x="26" y="6" width="48" height="19.333333" />
              <rect x="38" y="6" width="24" height="7.333333" />

              <rect x="26" y="108" width="48" height="19.333333" />
              <rect x="38" y="120" width="24" height="7.333333" />

              <path d="M 43.04 25.333333 A 8.5 8.5 0 0 0 56.96 25.333333" />
              <path d="M 43.04 108 A 8.5 8.5 0 0 1 56.96 108" />

              <path d="M 10.8 6 A 2.8 2.8 0 0 1 8 8.8" />
              <path d="M 89.2 6 A 2.8 2.8 0 0 0 92 8.8" />
              <path d="M 10.8 127.333333 A 2.8 2.8 0 0 0 8 124.533333" />
              <path d="M 89.2 127.333333 A 2.8 2.8 0 0 1 92 124.533333" />
            </g>

            <g fill={lineColor}>
              <circle cx="50" cy="66.666667" r="0.65" />
              <circle cx="50" cy="18.666667" r="0.65" />
              <circle cx="50" cy="114.666667" r="0.65" />
            </g>
          </>
        )}
      </svg>
    </div>
  );
}

function ColorSetting({
  label,
  value,
  onChange,
  buttonPrefix,
  footer,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  buttonPrefix: string;
  footer?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <label className="text-sm font-semibold text-slate-700">{label}</label>

      <div className="mt-2 flex items-center gap-3">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1"
        />

        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {presetColors.map((color) => (
          <button
            key={`${buttonPrefix}-${color.value}`}
            type="button"
            onClick={() => onChange(color.value)}
            title={color.label}
            className="h-7 w-7 rounded-full border border-slate-400"
            style={{ backgroundColor: color.value }}
          />
        ))}
      </div>

      {footer}
    </div>
  );
}

type ActivityCreatorProps = {
  initialActivity?: Activity;
  // Initial state for unsaved screenshot activities; not an existing DB record.
  draftActivity?: Activity;
  draftKind?: "screenshot" | "curriculum";
};

type NormalizedCreatorState = {
  selectedPitchBackground: PitchBackgroundType;
  pitchView: {
    zoom: number;
    panX: number;
    panY: number;
    rotationDegrees: number;
    pitchAssetVersion: number;
    coordinateSystem: "legacyCanvas" | "canonicalPitchV1";
    sourcePlatform: "ios" | "web";
    clientActivityId?: string;
    viewportWidth?: number;
    viewportHeight?: number;
  };
  objects: PitchObject[];
  lines: PitchLine[];
  settings: {
    team1Color: string;
    team2Color: string;
    playerTextColor: string;
    team1Shape: PlayerShape;
    team2Shape: PlayerShape;
    coneColor: string;
    lineColor: string;
    playerDefaultSize: number;
    coneDefaultSize: number;
    mannequinDefaultSize: number;
    ballDefaultSize: number;
    playerDisplayMode: PlayerDisplayMode;
    lineDefaultWidth: number;
    defaultFrameDurationMs: number;
  };
};

function getInitialCreatorState(initialActivity?: Activity) {
  return initialActivity?.creatorState;
}

function isColorObject(
  value: unknown,
): value is { red: number; green: number; blue: number; opacity?: number } {
  if (!value || typeof value !== "object") {
    return false;
  }

  const maybeColor = value as {
    red?: unknown;
    green?: unknown;
    blue?: unknown;
  };

  return (
    typeof maybeColor.red === "number" &&
    typeof maybeColor.green === "number" &&
    typeof maybeColor.blue === "number"
  );
}

function colorToCss(value: unknown, fallback: string) {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  if (!isColorObject(value)) {
    return fallback;
  }

  const red = Math.round(clamp(value.red, 0, 1) * 255);
  const green = Math.round(clamp(value.green, 0, 1) * 255);
  const blue = Math.round(clamp(value.blue, 0, 1) * 255);

  return `#${[red, green, blue]
    .map((component) => component.toString(16).padStart(2, "0"))
    .join("")}`;
}
function cssToColorObject(value: string) {
  const normalizedValue = value.trim();
  const hexMatch = normalizedValue.match(/^#?([0-9a-f]{6})$/i);

  if (!hexMatch) {
    return { red: 0, green: 0, blue: 0, opacity: 1 };
  }

  const hexValue = hexMatch[1];

  return {
    red: parseInt(hexValue.slice(0, 2), 16) / 255,
    green: parseInt(hexValue.slice(2, 4), 16) / 255,
    blue: parseInt(hexValue.slice(4, 6), 16) / 255,
    opacity: 1,
  };
}

function getFiniteNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function isPitchBackground(value: unknown): value is PitchBackgroundType {
  return (
    value === "pitchGreen" ||
    value === "pitchGreenTilted" ||
    value === "pitchWhite" ||
    value === "pitchWhiteTilted" ||
    value === "greenBlank" ||
    value === "whiteBlank"
  );
}

function isPlayerShape(value: unknown): value is PlayerShape {
  return (
    value === "circle" ||
    value === "triangle" ||
    value === "square" ||
    value === "diamond"
  );
}

function isPlayerDisplayMode(value: unknown): value is PlayerDisplayMode {
  return (
    value === "number" ||
    value === "name" ||
    value === "both" ||
    value === "none"
  );
}

function isObjectToolType(value: unknown): value is ObjectToolType {
  return (
    value === "team1" ||
    value === "team2" ||
    value === "cone" ||
    value === "ball" ||
    value === "mannequin" ||
    value === "miniGoal" ||
    value === "fullGoal" ||
    value === "textBox"
  );
}

function isCreatorStateV2(initialCreatorState?: ActivityCreatorState) {
  return Boolean(
    initialCreatorState &&
    "schemaVersion" in initialCreatorState &&
    initialCreatorState.schemaVersion === 2 &&
    "pitch" in initialCreatorState,
  );
}

function normalizeV2Coordinate(value: unknown) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0;
  }

  return clamp(value * 100, 0, 100);
}

function normalizeV1Coordinate(value: unknown) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0;
  }

  return clamp(value, 0, 100);
}

function normalizeCreatorState(
  initialCreatorState?: ActivityCreatorState,
): NormalizedCreatorState {
  const defaultState: NormalizedCreatorState = {
    selectedPitchBackground: "pitchGreen",
    pitchView: {
      zoom: 1,
      panX: 0,
      panY: 0,
      rotationDegrees: 0,
      pitchAssetVersion: 2,
      coordinateSystem: "canonicalPitchV1",
      sourcePlatform: "web",
    },
    objects: [],
    lines: [],
    settings: {
      team1Color: "#2563eb",
      team2Color: "#dc2626",
      playerTextColor: "#ffffff",
      team1Shape: "circle",
      team2Shape: "circle",
      coneColor: "#f97316",
      lineColor: "#111827",
      playerDefaultSize: 24,
      coneDefaultSize: 14,
      mannequinDefaultSize: 12,
      ballDefaultSize: 14,
      playerDisplayMode: "number",
      lineDefaultWidth: 4,
      defaultFrameDurationMs: DEFAULT_FRAME_DURATION_MS,
    },
  };

  if (!initialCreatorState) {
    return defaultState;
  }

  if (isCreatorStateV2(initialCreatorState)) {
    const creatorState = initialCreatorState as ActivityCreatorState & {
      pitch?: Record<string, unknown>;
      settings?: Record<string, unknown>;
      objects?: unknown[];
      lines?: unknown[];
    };

    const creatorStateRecord = creatorState as Record<string, unknown>;
    const settings = creatorState.settings ?? {};

    return {
      selectedPitchBackground: isPitchBackground(creatorState.pitch?.background)
        ? creatorState.pitch.background
        : defaultState.selectedPitchBackground,
      pitchView: {
        zoom: getFiniteNumber(
          creatorState.pitch?.zoom,
          defaultState.pitchView.zoom,
        ),
        panX: getFiniteNumber(
          creatorState.pitch?.offsetX,
          defaultState.pitchView.panX,
        ),
        panY: getFiniteNumber(
          creatorState.pitch?.offsetY,
          defaultState.pitchView.panY,
        ),
        rotationDegrees: getFiniteNumber(
          creatorState.pitch?.rotationDegrees,
          defaultState.pitchView.rotationDegrees,
        ),
        pitchAssetVersion: getFiniteNumber(
          creatorState.pitch?.pitchAssetVersion,
          defaultState.pitchView.pitchAssetVersion,
        ),
        coordinateSystem:
          creatorState.pitch?.coordinateSystem === "legacyCanvas"
            ? "legacyCanvas"
            : "canonicalPitchV1",
        sourcePlatform:
          creatorStateRecord.sourcePlatform === "ios" ? "ios" : "web",
        clientActivityId:
          typeof creatorStateRecord.clientActivityId === "string"
            ? creatorStateRecord.clientActivityId
            : undefined,
        // Preserve the source canvas used by iOS to size markers in previews.
        viewportWidth: getFiniteNumber(creatorState.pitch?.viewportWidth, 0) > 0
          ? getFiniteNumber(creatorState.pitch?.viewportWidth, 0)
          : undefined,
        viewportHeight: getFiniteNumber(creatorState.pitch?.viewportHeight, 0) > 0
          ? getFiniteNumber(creatorState.pitch?.viewportHeight, 0)
          : undefined,
      },
      objects: (creatorState.objects ?? []).reduce<PitchObject[]>(
        (normalizedObjects, rawObject) => {
          const object = rawObject as Record<string, unknown>;
          const type = object.type;

          if (!isObjectToolType(type)) {
            return normalizedObjects;
          }

          normalizedObjects.push({
            id: typeof object.id === "string" ? object.id : makeId(),
            type,
            x: normalizeV2Coordinate(object.x),
            y: normalizeV2Coordinate(object.y),
            label:
              typeof object.label === "string"
                ? object.label
                : typeof object.number === "string"
                  ? object.number
                  : "",
            playerName:
              typeof object.playerName === "string"
                ? object.playerName
                : typeof object.name === "string"
                  ? object.name
                  : "",
            rotation:
              typeof object.rotation === "number"
                ? object.rotation
                : typeof object.rotationDegrees === "number"
                  ? object.rotationDegrees
                  : 0,
            fillColor:
              type === "team1"
                ? colorToCss(
                    object.fillColor,
                    colorToCss(settings.team1DefaultColor, "#2563eb"),
                  )
                : type === "team2"
                  ? colorToCss(
                      object.fillColor,
                      colorToCss(settings.team2DefaultColor, "#dc2626"),
                    )
                  : type === "cone"
                    ? colorToCss(
                        object.fillColor,
                        colorToCss(settings.coneDefaultColor, "#f97316"),
                      )
                    : undefined,
            size: typeof object.size === "number" ? object.size : undefined,
            textColor: colorToCss(
              object.textColor,
              type === "team1" || type === "team2"
                ? colorToCss(settings.playerTextDefaultColor, "#ffffff")
                : "#111827",
            ),
            nameFontSize:
              typeof object.nameFontSize === "number"
                ? object.nameFontSize
                : undefined,
            playerShape:
              object.playerShape === "triangle" ||
              object.playerShape === "square" ||
              object.playerShape === "diamond" ||
              object.playerShape === "circle"
                ? object.playerShape
                : "circle",
            playerDisplayModeOverride: isPlayerDisplayMode(
              object.playerDisplayModeOverride,
            )
              ? object.playerDisplayModeOverride
              : undefined,
            textContent:
              typeof object.textContent === "string"
                ? object.textContent
                : "Text",
            fontSize:
              typeof object.fontSize === "number" ? object.fontSize : undefined,
          });

          return normalizedObjects;
        },
        [],
      ),
      lines: (creatorState.lines ?? [])
        .map<PitchLine>((rawLine) => {
          const line = rawLine as Record<string, unknown>;
          const points = Array.isArray(line.points) ? line.points : [];

          return {
            id: typeof line.id === "string" ? line.id : makeId(),
            points: points.map((rawPoint) => {
              const point = rawPoint as Record<string, unknown>;

              return {
                x: normalizeV2Coordinate(point.x),
                y: normalizeV2Coordinate(point.y),
              };
            }),
            dashed: Boolean(line.dashed ?? line.isDashed),
            arrow:
              Boolean(line.arrow ?? line.isArrow ?? (line.lineStyle === "dribble")),
            color: colorToCss(line.color, "#111827"),
            lineWidth: getFiniteNumber(line.lineWidth, 4),
            lineStyle: line.lineStyle === "dribble" || line.lineStyle === "rectangle" || line.lineStyle === "circle" ? line.lineStyle : "standard",
            fillColor: line.fillColor == null ? null : colorToCss(line.fillColor, "#2563eb"),
          stripedFill: line.stripedFill === true,
          isLocked: line.isLocked === true,
          };
        })
        .filter((line) => line.points.length >= 2),
      settings: {
        team1Color: colorToCss(settings.team1DefaultColor, "#2563eb"),
        team2Color: colorToCss(settings.team2DefaultColor, "#dc2626"),
        playerTextColor: colorToCss(
          settings.playerTextDefaultColor,
          defaultState.settings.playerTextColor,
        ),
        team1Shape: isPlayerShape(settings.team1DefaultShape)
          ? settings.team1DefaultShape
          : defaultState.settings.team1Shape,
        team2Shape: isPlayerShape(settings.team2DefaultShape)
          ? settings.team2DefaultShape
          : defaultState.settings.team2Shape,
        coneColor: colorToCss(settings.coneDefaultColor, "#f97316"),
        lineColor: defaultState.settings.lineColor,
        playerDefaultSize:
          typeof settings.playerDefaultSize === "number"
            ? settings.playerDefaultSize
            : defaultState.settings.playerDefaultSize,
        coneDefaultSize:
          typeof settings.coneDefaultSize === "number"
            ? settings.coneDefaultSize
            : defaultState.settings.coneDefaultSize,
        mannequinDefaultSize: defaultState.settings.mannequinDefaultSize,
        ballDefaultSize: defaultState.settings.ballDefaultSize,
        playerDisplayMode: isPlayerDisplayMode(settings.playerDisplayMode)
          ? settings.playerDisplayMode
          : defaultState.settings.playerDisplayMode,
        lineDefaultWidth: getFiniteNumber(
          settings.lineDefaultWidth,
          defaultState.settings.lineDefaultWidth,
        ),
        defaultFrameDurationMs: clamp(
          getFiniteNumber(
            settings.defaultFrameDurationMs,
            defaultState.settings.defaultFrameDurationMs,
          ),
          250,
          10000,
        ),
      },
    };
  }

  const creatorState = initialCreatorState as ActivityCreatorState & {
    selectedPitchBackground?: unknown;
    settings?: Record<string, unknown>;
    objects?: unknown[];
    lines?: unknown[];
  };

  const settings = creatorState.settings ?? {};

  return {
    selectedPitchBackground: isPitchBackground(
      creatorState.selectedPitchBackground,
    )
      ? creatorState.selectedPitchBackground
      : defaultState.selectedPitchBackground,
    pitchView: defaultState.pitchView,
    objects: (creatorState.objects ?? []).reduce<PitchObject[]>(
      (normalizedObjects, rawObject) => {
        const object = rawObject as Record<string, unknown>;
        const type = object.type;

        if (!isObjectToolType(type)) {
          return normalizedObjects;
        }

        normalizedObjects.push({
          id: typeof object.id === "string" ? object.id : makeId(),
          type,
          x: normalizeV1Coordinate(object.x),
          y: normalizeV1Coordinate(object.y),
          label: typeof object.label === "string" ? object.label : "",
          playerName:
            typeof object.playerName === "string" ? object.playerName : "",
          rotation: typeof object.rotation === "number" ? object.rotation : 0,
          fillColor:
            typeof object.fillColor === "string" ? object.fillColor : undefined,
          size: typeof object.size === "number" ? object.size : undefined,
          textColor:
            typeof object.textColor === "string"
              ? object.textColor
              : type === "team1" || type === "team2"
                ? typeof settings.playerTextColor === "string"
                  ? settings.playerTextColor
                  : "#ffffff"
                : undefined,
          nameFontSize:
            typeof object.nameFontSize === "number"
              ? object.nameFontSize
              : undefined,
          playerShape:
            object.playerShape === "triangle" ||
            object.playerShape === "square" ||
            object.playerShape === "diamond" ||
            object.playerShape === "circle"
              ? object.playerShape
              : "circle",
          playerDisplayModeOverride: isPlayerDisplayMode(
            object.playerDisplayModeOverride,
          )
            ? object.playerDisplayModeOverride
            : undefined,
          textContent:
            typeof object.textContent === "string"
              ? object.textContent
              : "Text",
          fontSize:
            typeof object.fontSize === "number" ? object.fontSize : undefined,
        });

        return normalizedObjects;
      },
      [],
    ),
    lines: (creatorState.lines ?? [])
      .map<PitchLine>((rawLine) => {
        const line = rawLine as Record<string, unknown>;
        const points = Array.isArray(line.points) ? line.points : [];

        return {
          id: typeof line.id === "string" ? line.id : makeId(),
          points: points.map((rawPoint) => {
            const point = rawPoint as Record<string, unknown>;

            return {
              x: normalizeV1Coordinate(point.x),
              y: normalizeV1Coordinate(point.y),
            };
          }),
          dashed: Boolean(line.dashed),
          arrow: Boolean(line.arrow ?? line.isArrow ?? (line.lineStyle === "dribble")),
          color:
            typeof line.color === "string"
              ? line.color
              : defaultState.settings.lineColor,
          lineWidth: getFiniteNumber(line.lineWidth, 4),
          lineStyle: line.lineStyle === "dribble" || line.lineStyle === "rectangle" || line.lineStyle === "circle" ? line.lineStyle : "standard",
          fillColor: line.fillColor == null ? null : colorToCss(line.fillColor, "#2563eb"),
          stripedFill: line.stripedFill === true,
          isLocked: line.isLocked === true,
        };
      })
      .filter((line) => line.points.length >= 2),
    settings: {
      team1Color:
        typeof settings.team1Color === "string"
          ? settings.team1Color
          : defaultState.settings.team1Color,
      team2Color:
        typeof settings.team2Color === "string"
          ? settings.team2Color
          : defaultState.settings.team2Color,
      playerTextColor:
        typeof settings.playerTextColor === "string"
          ? settings.playerTextColor
          : colorToCss(
              settings.playerTextDefaultColor,
              defaultState.settings.playerTextColor,
            ),
      team1Shape: isPlayerShape(settings.team1Shape)
        ? settings.team1Shape
        : defaultState.settings.team1Shape,
      team2Shape: isPlayerShape(settings.team2Shape)
        ? settings.team2Shape
        : defaultState.settings.team2Shape,
      coneColor:
        typeof settings.coneColor === "string"
          ? settings.coneColor
          : defaultState.settings.coneColor,
      lineColor:
        typeof settings.lineColor === "string"
          ? settings.lineColor
          : defaultState.settings.lineColor,
      playerDefaultSize:
        typeof settings.playerDefaultSize === "number"
          ? settings.playerDefaultSize
          : defaultState.settings.playerDefaultSize,
      coneDefaultSize:
        typeof settings.coneDefaultSize === "number"
          ? settings.coneDefaultSize
          : defaultState.settings.coneDefaultSize,
      mannequinDefaultSize:
        typeof settings.mannequinDefaultSize === "number"
          ? settings.mannequinDefaultSize
          : defaultState.settings.mannequinDefaultSize,
      ballDefaultSize:
        typeof settings.ballDefaultSize === "number"
          ? settings.ballDefaultSize
          : defaultState.settings.ballDefaultSize,
      playerDisplayMode: isPlayerDisplayMode(settings.playerDisplayMode)
        ? settings.playerDisplayMode
        : defaultState.settings.playerDisplayMode,
      lineDefaultWidth: getFiniteNumber(
        settings.lineDefaultWidth,
        defaultState.settings.lineDefaultWidth,
      ),
      defaultFrameDurationMs: clamp(
        getFiniteNumber(
          settings.defaultFrameDurationMs,
          defaultState.settings.defaultFrameDurationMs,
        ),
        250,
        10000,
      ),
    },
  };
}

function deepCopyObjects(objects: PitchObject[]) {
  return objects.map((object) => ({ ...object }));
}

function deepCopyLines(lines: PitchLine[]) {
  return lines.map((line) => ({
    ...line,
    points: line.points.map((point) => ({ ...point })),
  }));
}

function getInitialFrames(
  initialCreatorState: ActivityCreatorState | undefined,
  fallbackState: NormalizedCreatorState,
): { frames: ActivityFrame[]; activeFrameId: string } {
  if (
    initialCreatorState &&
    "schemaVersion" in initialCreatorState &&
    initialCreatorState.schemaVersion === 3 &&
    "frames" in initialCreatorState &&
    Array.isArray(initialCreatorState.frames) &&
    initialCreatorState.frames.length > 0
  ) {
    const normalizedFrames = initialCreatorState.frames.map((frame, index) => {
      const normalized = normalizeCreatorState({
        schemaVersion: 2,
        sourcePlatform: initialCreatorState.sourcePlatform,
        clientActivityId: initialCreatorState.clientActivityId,
        pitch: initialCreatorState.pitch,
        settings: initialCreatorState.settings,
        objects: frame.objects ?? [],
        lines: frame.lines ?? [],
      });

      return {
        id: frame.id || makeId(),
        name: frame.name?.trim() || `Tab ${index + 1}`,
        durationMs: Math.max(
          250,
          frame.durationMs ?? DEFAULT_FRAME_DURATION_MS,
        ),
        objects: normalized.objects,
        lines: normalized.lines,
      };
    });

    // Always open an existing activity on the first tab.
    return {
      frames: normalizedFrames,
      activeFrameId: normalizedFrames[0].id,
    };
  }

  const firstFrameId = makeId();
  return {
    activeFrameId: firstFrameId,
    frames: [
      {
        id: firstFrameId,
        name: "Tab 1",
        durationMs: fallbackState.settings.defaultFrameDurationMs,
        objects: deepCopyObjects(fallbackState.objects),
        lines: deepCopyLines(fallbackState.lines),
      },
    ],
  };
}

export default function ActivityCreator({
  initialActivity,
  draftActivity,
  draftKind = "screenshot",
}: ActivityCreatorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planningTeamId = searchParams.get("planningTeamId");
  const planningStandalone = searchParams.get("planningStandalone") === "1";
  const planningActivityRowId = searchParams.get("planningActivityRowId");
  const planningPracticeId = searchParams.get("planningPracticeId");
  const initialCreatorState = getInitialCreatorState(initialActivity ?? draftActivity);
  const normalizedInitialCreatorState = useMemo(() => {
    if (
      initialCreatorState &&
      "schemaVersion" in initialCreatorState &&
      initialCreatorState.schemaVersion === 3 &&
      "frames" in initialCreatorState &&
      initialCreatorState.frames.length > 0
    ) {
      // Edit mode should always initialize the pitch from Tab 1,
      // regardless of which tab was active when the activity was last saved.
      const activeFrame = initialCreatorState.frames[0];

      return normalizeCreatorState({
        schemaVersion: 2,
        sourcePlatform: initialCreatorState.sourcePlatform,
        clientActivityId: initialCreatorState.clientActivityId,
        pitch: initialCreatorState.pitch,
        settings: initialCreatorState.settings,
        objects: activeFrame.objects,
        lines: activeFrame.lines,
      });
    }

    return normalizeCreatorState(initialCreatorState);
  }, [initialCreatorState]);
  const normalizedInitialFrames = useMemo(
    () => getInitialFrames(initialCreatorState, normalizedInitialCreatorState),
    [initialCreatorState, normalizedInitialCreatorState],
  );
  // View-only tracing reference. Never serialized into creatorState or saved to Supabase.
  const traceUploadRef = useRef<HTMLInputElement | null>(null);
  const [traceReference, setTraceReference] = useState<TraceReference | null>(null);
  const [showTraceReference, setShowTraceReference] = useState(true);
  const [traceControlsOpen, setTraceControlsOpen] = useState(false);
  const [traceError, setTraceError] = useState("");

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(TRACE_REFERENCE_KEY);
      if (!stored || !draftActivity || draftKind !== "screenshot") return;
      const decoded = JSON.parse(stored) as TraceReference;
      if (typeof decoded.image === "string" && decoded.image.startsWith("data:image/")) {
        setTraceReference(decoded);
        setTraceControlsOpen(true);
        if (!draftActivity.creatorState) setSelectedPitchBackground("greenBlank");
      }
    } catch { /* Corrupt or unavailable session reference. */ }
  }, [draftActivity, draftKind]);

  function updateTraceReference(updater: (current: TraceReference) => TraceReference) {
    setTraceReference(current => {
      if (!current) return null;
      const next = updater(current);
      try { window.sessionStorage.setItem(TRACE_REFERENCE_KEY, JSON.stringify(next)); } catch { /* Temporary reference is still available in memory. */ }
      return next;
    });
  }

  async function chooseTraceImage(file?: File) {
    if (!file) return;
    setTraceError("");
    try {
      const image = await prepareTraceImage(file);
      const reference = defaultTraceReference(image);
      setTraceReference(reference);
      setShowTraceReference(true);
      setTraceControlsOpen(true);
      setTraceCollapsed(false);
      setTracePanelPosition({left:Math.max(8,Math.min(180,window.innerWidth-264)),top:Math.max(8,Math.min(140,window.innerHeight-300))});
      try { window.sessionStorage.setItem(TRACE_REFERENCE_KEY, JSON.stringify(reference)); } catch { /* Image remains usable in memory. */ }
    } catch (error) {
      setTraceError(error instanceof Error ? error.message : "Unable to load reference image.");
    } finally {
      if (traceUploadRef.current) traceUploadRef.current.value = "";
    }
  }

  function removeTraceReference() {
    setTraceReference(null);
    setTraceControlsOpen(false);
    setTraceError("");
    window.sessionStorage.removeItem(TRACE_REFERENCE_KEY);
  }

  const pitchRef = useRef<HTMLDivElement | null>(null);
  // The pitch has a canonical 1000-unit visual width. Object sizes and text
  // must follow the rendered pitch width (including Fit / responsive layouts),
  // without modifying their persisted activity values.
  const [pitchCanvasWidth, setPitchCanvasWidth] = useState(1000);
  const pitchObjectScale = pitchCanvasWidth / 1000;
  const pitchSectionRef = useRef<HTMLElement | null>(null);
  const pitchControlsBoundaryRef = useRef<HTMLDivElement | null>(null);
  const controlBarRef = useRef<HTMLElement | null>(null);
  const frameManagerRef = useRef<HTMLDivElement | null>(null);
  const lineOptionsPopupRef = useRef<HTMLDivElement | null>(null);
  const [pinnedControlBarHeight, setPinnedControlBarHeight] = useState(0);
  const [dockedPitchControls, setDockedPitchControls] = useState<{
    isDocked: boolean;
    left: number;
    width: number;
    top: number;
  }>({ isDocked: false, left: 0, width: 0, top: 0 });
  const [hasLoadedUserSettings, setHasLoadedUserSettings] = useState(false);

  const [selectedTool, setSelectedTool] = useState<ToolType | null>("team1");
  const [selectedShapeStyle, setSelectedShapeStyle] = useState<ShapeStyle>("line");
  const [showShapeMenu, setShowShapeMenu] = useState(false);
  const [drawMenuPosition, setDrawMenuPosition] = useState({left:0,top:0});
  const [areaMode, setAreaMode] = useState(false);
  const [areaBox, setAreaBox] = useState<AreaBox|null>(null);
  const areaGesture = useRef<{start:AreaPoint; box:AreaBox; moving:boolean; objects:PitchObject[]; lines:PitchLine[]; changed:boolean}|null>(null);
  const [tracePanelPosition,setTracePanelPosition] = useState({left:8,top:100});
  const [traceCollapsed,setTraceCollapsed] = useState(false);
  useEffect(()=>{
    const close=(e:globalThis.PointerEvent)=>{if(e.target instanceof Element && !e.target.closest('[data-draw-menu]'))setShowShapeMenu(false);};
    document.addEventListener('pointerdown',close); return ()=>document.removeEventListener('pointerdown',close);
  },[]);
  useEffect(()=>{
    const paste=(e:ClipboardEvent)=>{
      if(e.target instanceof Element && e.target.closest('input,textarea,[contenteditable=true]'))return;
      const file=Array.from(e.clipboardData?.items??[]).find(i=>i.kind==='file' && i.type.startsWith('image/'))?.getAsFile();
      if(file){e.preventDefault();void chooseTraceImage(file);}
    };window.addEventListener('paste',paste);return()=>window.removeEventListener('paste',paste);
  },[]);
  const [showShapeFillPicker, setShowShapeFillPicker] = useState(false);
  const [showSelectedLineProperties, setShowSelectedLineProperties] = useState(false);
  const [showGroupPlayerColors, setShowGroupPlayerColors] = useState(false);
  const [mobileToolGroup, setMobileToolGroup] =
    useState<MobileToolGroup>("objects");
  const [selectedPitchBackground, setSelectedPitchBackground] =
    useState<PitchBackgroundType>(
      normalizedInitialCreatorState.selectedPitchBackground,
    );
  const initialActiveFrame =
    normalizedInitialFrames.frames.find(
      (frame) => frame.id === normalizedInitialFrames.activeFrameId,
    ) ?? normalizedInitialFrames.frames[0];
  const [frames, setFrames] = useState<ActivityFrame[]>(
    normalizedInitialFrames.frames,
  );
  const [activeFrameId, setActiveFrameId] = useState(
    normalizedInitialFrames.activeFrameId,
  );
  const [objects, setObjects] = useState<PitchObject[]>(
    deepCopyObjects(initialActiveFrame.objects),
  );
  const [lines, setLines] = useState<PitchLine[]>(
    deepCopyLines(initialActiveFrame.lines),
  );
  const [isPlayingAnimation, setIsPlayingAnimation] = useState(false);
  const [playbackFrameIndex, setPlaybackFrameIndex] = useState(0);
  const [showActivityTabs, setShowActivityTabs] = useState(
    Boolean(initialActivity || draftActivity) && normalizedInitialFrames.frames.length > 1,
  );
  const [showFrameManager, setShowFrameManager] = useState(false);
  const [frameManagerPosition, setFrameManagerPosition] = useState({
    left: 24,
    top: 24,
  });
  const [frameManagerDragState, setFrameManagerDragState] =
    useState<PopOutDragState | null>(null);
  const [showAnimationDurations, setShowAnimationDurations] = useState(false);
  const [addElementsToPreviousSlides, setAddElementsToPreviousSlides] = useState(true);
  const [propagationNotice, setPropagationNotice] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (!propagationNotice) return;
    const timer = window.setTimeout(() => setPropagationNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [propagationNotice]);
  const [defaultFrameDurationMs, setDefaultFrameDurationMs] = useState(
    normalizedInitialCreatorState.settings.defaultFrameDurationMs,
  );
  const [isDashed, setIsDashed] = useState(false);
  const [isArrow, setIsArrow] = useState(false);
  const [isSnapToLines, setIsSnapToLines] = useState(false);
  const [isStraightGuideEnabled, setIsStraightGuideEnabled] = useState(true);
  const [showLineOptions, setShowLineOptions] = useState(false);
  const [lineOptionsPopupPosition, setLineOptionsPopupPosition] = useState({
    left: 16,
    top: 16,
  });
  const [lineOptionsPopupSize, setLineOptionsPopupSize] = useState({
    width: 330,
    height: 440,
  });
  const [lineOptionsResizeState, setLineOptionsResizeState] =
    useState<LineOptionsResizeState | null>(null);
  const [straightGuideAngle, setStraightGuideAngle] = useState<number | null>(null);

  useEffect(() => {
    try {
      const savedSize = window.localStorage.getItem(LINE_OPTIONS_SIZE_KEY);

      if (!savedSize) {
        return;
      }

      const parsed = JSON.parse(savedSize) as {
        width?: unknown;
        height?: unknown;
      };

      if (
        typeof parsed.width === "number" &&
        Number.isFinite(parsed.width) &&
        typeof parsed.height === "number" &&
        Number.isFinite(parsed.height)
      ) {
        setLineOptionsPopupSize({
          width: clamp(parsed.width, 300, 620),
          height: clamp(parsed.height, 320, 760),
        });
      }
    } catch (error) {
      console.error("Unable to load saved Shape Options size.", error);
    }
  }, []);

  useEffect(() => {
    if (!lineOptionsResizeState) {
      return;
    }

    const resizeState = lineOptionsResizeState;

    function handleLineOptionsResizeMove(event: globalThis.PointerEvent) {
      const maxWidth = Math.max(
        300,
        window.innerWidth - lineOptionsPopupPosition.left - 12,
      );
      const maxHeight = Math.max(
        320,
        window.innerHeight - lineOptionsPopupPosition.top - 12,
      );

      const width = clamp(
        resizeState.startWidth + (event.clientX - resizeState.startClientX),
        300,
        Math.min(700, maxWidth),
      );
      const height = clamp(
        resizeState.startHeight + (event.clientY - resizeState.startClientY),
        320,
        Math.min(900, maxHeight),
      );

      setLineOptionsPopupSize({ width, height });
    }

    function handleLineOptionsResizeEnd() {
      setLineOptionsResizeState(null);

      try {
        window.localStorage.setItem(
          LINE_OPTIONS_SIZE_KEY,
          JSON.stringify(lineOptionsPopupSize),
        );
      } catch (error) {
        console.error("Unable to save Shape Options size.", error);
      }
    }

    window.addEventListener("pointermove", handleLineOptionsResizeMove);
    window.addEventListener("pointerup", handleLineOptionsResizeEnd);
    window.addEventListener("pointercancel", handleLineOptionsResizeEnd);

    return () => {
      window.removeEventListener("pointermove", handleLineOptionsResizeMove);
      window.removeEventListener("pointerup", handleLineOptionsResizeEnd);
      window.removeEventListener("pointercancel", handleLineOptionsResizeEnd);
    };
  }, [
    lineOptionsResizeState,
    lineOptionsPopupPosition.left,
    lineOptionsPopupPosition.top,
    lineOptionsPopupSize,
  ]);

  useEffect(() => {
    if (!showLineOptions) {
      return;
    }

    function handleLineOptionsOutsidePointerDown(event: globalThis.PointerEvent) {
      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      if (
        target.closest('[data-line-options-popup="true"]') ||
        target.closest('[data-line-options-trigger="true"]')
      ) {
        return;
      }

      setShowLineOptions(false);
    }

    function handleLineOptionsEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowLineOptions(false);
      }
    }

    document.addEventListener(
      "pointerdown",
      handleLineOptionsOutsidePointerDown,
      true,
    );
    window.addEventListener("keydown", handleLineOptionsEscape);

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleLineOptionsOutsidePointerDown,
        true,
      );
      window.removeEventListener("keydown", handleLineOptionsEscape);
    };
  }, [showLineOptions]);
  const [draggingObjectId, setDraggingObjectId] = useState<string | null>(null);
  const [activeLinePoints, setActiveLinePoints] = useState<
    { x: number; y: number }[]
  >([]);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [lineDragState, setLineDragState] = useState<LineDragState | null>(null);
  const [message, setMessage] = useState("");
  const [showToolbarSettings, setShowToolbarSettings] = useState(false);
  const [isToolbarOnLeft, setIsToolbarOnLeft] = useState(false);
  const [isControlBarPinned, setIsControlBarPinned] = useState(false);
  const [isPitchPoppedOut, setIsPitchPoppedOut] = useState(false);
  const [popOutPosition, setPopOutPosition] = useState({ left: 24, top: 8 });
  const [popOutSize, setPopOutSize] = useState({ width: 1000, height: 700 });
  const [popOutToolbarTop, setPopOutToolbarTop] = useState(0);
  const [popOutResizeState, setPopOutResizeState] = useState<LineOptionsResizeState | null>(null);
  const normalWorkspaceWidth = useRef(1000);
  const popOutLayoutRef = useRef({ left: 24, top: 8, width: 1000, height: 700 });

  function constrainPopOutLayout(layout: {left:number; top:number; width:number; height:number}) {
    const maxWidth = Math.max(1, window.innerWidth - 16);
    const maxHeight = Math.max(1, window.innerHeight - 16);
    const width = clamp(layout.width, Math.min(720, maxWidth), maxWidth);
    const height = clamp(layout.height, Math.min(320, maxHeight), maxHeight);
    return { width, height, left: clamp(layout.left, 8, Math.max(8, window.innerWidth-width-8)),
      top: clamp(layout.top, 8, Math.max(8, window.innerHeight-height-8)) };
  }

  function applyPopOutLayout(layout: {left:number; top:number; width:number; height:number}, persist = true) {
    const next = constrainPopOutLayout(layout);
    popOutLayoutRef.current = next;
    setPopOutPosition({left:next.left, top:next.top});
    setPopOutSize({width:next.width, height:next.height});
    if (persist) {
      try { window.localStorage.setItem(PITCH_POPOUT_LAYOUT_KEY, JSON.stringify(next)); } catch { /* Layout remains available for this visit. */ }
    }
  }

  function defaultPopOutLayout() {
    const width = Math.min(normalWorkspaceWidth.current, window.innerWidth - 16);
    return {width, height:window.innerHeight-16, left:(window.innerWidth-width)/2, top:8};
  }

  function updatePopOutToolbar() {
    const section = pitchSectionRef.current;
    const boundary = pitchControlsBoundaryRef.current;
    if (!section || !boundary) return;
    const header = section.querySelector('[data-popout-header]');
    const top = header?.getBoundingClientRect().bottom ?? section.getBoundingClientRect().top;
    setPopOutToolbarTop(Math.max(0, top + 4 - boundary.getBoundingClientRect().top));
  }

  useEffect(() => {
    if (!isPitchPoppedOut) return;
    const onResize = () => applyPopOutLayout(popOutLayoutRef.current, false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isPitchPoppedOut]);

  useEffect(() => {
    if (!isPitchPoppedOut) return;
    updatePopOutToolbar();
  }, [isPitchPoppedOut, popOutSize, popOutPosition]);

  useEffect(() => {
    if (!popOutResizeState) return;
    const start = popOutResizeState;
    const move = (event: globalThis.PointerEvent) => {
      const current = popOutLayoutRef.current;
      const width = start.startWidth + event.clientX-start.startClientX;
      const height = start.startHeight + event.clientY-start.startClientY;
      applyPopOutLayout({...current,width,height}, false);
    };
    const end = () => { applyPopOutLayout(popOutLayoutRef.current); setPopOutResizeState(null); };
    window.addEventListener('pointermove',move);
    window.addEventListener('pointerup',end);
    window.addEventListener('pointercancel',end);
    return () => { window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',end); window.removeEventListener('pointercancel',end); };
  }, [popOutResizeState]);
  const [popOutDragState, setPopOutDragState] =
    useState<PopOutDragState | null>(null);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [selectedObjectIds, setSelectedObjectIds] = useState<string[]>([]);
  const [selectedShapeIds, setSelectedShapeIds] = useState<string[]>([]);
  const groupDrag = useRef<{start: AreaPoint; objects: PitchObject[]; lines: PitchLine[]; changed: boolean} | null>(null);
  const [groupScale, setGroupScale] = useState(100);
  const groupScaleBase = useRef<{objects: PitchObject[]; lines: PitchLine[]} | null>(null);
  const groupScaleGesture = useRef(false);
  const groupSelectionKey = JSON.stringify([selectedObjectIds, selectedShapeIds]);
  useEffect(() => {
    setGroupScale(100);
    groupScaleBase.current = null;
    groupScaleGesture.current = false;
    setShowGroupPlayerColors(false);
  }, [groupSelectionKey]);
  useEffect(() => { setShowSelectedLineProperties(false); setShowShapeFillPicker(false); }, [selectedLineId]);
  const [isSavePanelOpen, setIsSavePanelOpen] = useState(false);
  const [isMetadataFormDirty, setIsMetadataFormDirty] = useState(false);
  const [showMetadataCloseWarning, setShowMetadataCloseWarning] =
    useState(false);
  const [showUnsavedChangesPrompt, setShowUnsavedChangesPrompt] =
    useState(false);
  const [pendingNavigationUrl, setPendingNavigationUrl] = useState<
    string | null
  >(null);

  const savedCreatorStateSnapshotRef = useRef<string | null>(null);
  const allowNavigationRef = useRef(false);

  const [team1Color, setTeam1Color] = useState(
    normalizedInitialCreatorState.settings.team1Color,
  );
  const [team2Color, setTeam2Color] = useState(
    normalizedInitialCreatorState.settings.team2Color,
  );
  const [playerTextColor, setPlayerTextColor] = useState(
    normalizedInitialCreatorState.settings.playerTextColor,
  );
  const [team1Shape, setTeam1Shape] = useState<PlayerShape>(
    normalizedInitialCreatorState.settings.team1Shape,
  );
  const [team2Shape, setTeam2Shape] = useState<PlayerShape>(
    normalizedInitialCreatorState.settings.team2Shape,
  );
  const [coneColor, setConeColor] = useState(
    normalizedInitialCreatorState.settings.coneColor,
  );
  const [lineColor, setLineColor] = useState(
    normalizedInitialCreatorState.settings.lineColor,
  );
  const [lineWidth, setLineWidth] = useState(
    normalizedInitialCreatorState.settings.lineDefaultWidth,
  );

  const [playerDefaultSize, setPlayerDefaultSize] = useState(
    normalizedInitialCreatorState.settings.playerDefaultSize,
  );
  const [coneDefaultSize, setConeDefaultSize] = useState(
    normalizedInitialCreatorState.settings.coneDefaultSize,
  );
  const [mannequinDefaultSize, setMannequinDefaultSize] = useState(
    normalizedInitialCreatorState.settings.mannequinDefaultSize,
  );
  const [ballDefaultSize, setBallDefaultSize] = useState(
    normalizedInitialCreatorState.settings.ballDefaultSize,
  );
  const [playerDisplayMode, setPlayerDisplayMode] = useState<PlayerDisplayMode>(
    normalizedInitialCreatorState.settings.playerDisplayMode,
  );

  const [isZoomLocked, setIsZoomLocked] = useState(true);
  const [isFitView, setIsFitView] = useState(false);
  // Pop-out is a temporary camera, not a change to the saved activity framing.
  const pageViewportBeforePopOut = useRef<{
    zoom: number; pan: { x: number; y: number }; isFitView: boolean;
    canvasWidth: number | null; width: number; height: number;
  } | null>(null);
  // When Zoom Area is used, expand the underlying canvas to the size that
  // makes the selected region fill the actual visible workspace.
  const [zoomAreaCanvasWidth, setZoomAreaCanvasWidth] = useState<number | null>(null);
  const [isZoomAreaMode, setIsZoomAreaMode] = useState(false);
  const [isPanMode, setIsPanMode] = useState(false);
  const [zoomAreaRect, setZoomAreaRect] = useState<{
    startX: number; startY: number; endX: number; endY: number;
  } | null>(null);
  const [zoom, setZoom] = useState(
    clamp(normalizedInitialCreatorState.pitchView.zoom, 0.25, 8),
  );
  const zoomRequestId = useRef(0);
  const [zoomPercentDraft, setZoomPercentDraft] = useState<string | null>(null);
  const [pan, setPan] = useState({
    x: normalizedInitialCreatorState.pitchView.panX,
    y: normalizedInitialCreatorState.pitchView.panY,
  });
  const [pitchRotationDegrees] = useState(
    normalizedInitialCreatorState.pitchView.rotationDegrees,
  );
  const [pitchAssetVersion] = useState(
    normalizedInitialCreatorState.pitchView.pitchAssetVersion,
  );
  const [pitchCoordinateSystem] = useState(
    normalizedInitialCreatorState.pitchView.coordinateSystem,
  );
  const [sourcePlatform] = useState(
    normalizedInitialCreatorState.pitchView.sourcePlatform,
  );
  const [clientActivityId] = useState(
    normalizedInitialCreatorState.pitchView.clientActivityId,
  );
  // Use the original coordinate canvas for iOS-origin preview sizing.
  // Editor CSS dimensions can change as users resize their browser.
  const [sourceViewportWidth] = useState(
    normalizedInitialCreatorState.pitchView.viewportWidth,
  );
  const [sourceViewportHeight] = useState(
    normalizedInitialCreatorState.pitchView.viewportHeight,
  );
  const [panState, setPanState] = useState<PanState | null>(null);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  useEffect(() => {
    if (!frameManagerDragState) {
      return;
    }

    const activeDragState = frameManagerDragState;

    function handleFrameManagerPointerMove(event: globalThis.PointerEvent) {
      const frameManager = frameManagerRef.current;

      if (!frameManager) {
        return;
      }

      const rect = frameManager.getBoundingClientRect();
      const maximumLeft = Math.max(
        0,
        window.innerWidth - Math.min(rect.width, window.innerWidth),
      );
      const maximumTop = Math.max(
        0,
        window.innerHeight - Math.min(rect.height, window.innerHeight),
      );

      setFrameManagerPosition({
        left: clamp(
          activeDragState.startLeft +
            (event.clientX - activeDragState.startClientX),
          0,
          maximumLeft,
        ),
        top: clamp(
          activeDragState.startTop +
            (event.clientY - activeDragState.startClientY),
          0,
          maximumTop,
        ),
      });
    }

    function handleFrameManagerPointerUp() {
      setFrameManagerDragState(null);
    }

    window.addEventListener("pointermove", handleFrameManagerPointerMove);
    window.addEventListener("pointerup", handleFrameManagerPointerUp);
    window.addEventListener("pointercancel", handleFrameManagerPointerUp);

    return () => {
      window.removeEventListener("pointermove", handleFrameManagerPointerMove);
      window.removeEventListener("pointerup", handleFrameManagerPointerUp);
      window.removeEventListener("pointercancel", handleFrameManagerPointerUp);
    };
  }, [frameManagerDragState]);

  useEffect(() => {
    if (!showFrameManager) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      const frameManager = frameManagerRef.current;

      if (!frameManager) {
        return;
      }

      const rect = frameManager.getBoundingClientRect();
      setFrameManagerPosition({
        left: Math.max(12, (window.innerWidth - rect.width) / 2),
        top: Math.max(12, (window.innerHeight - rect.height) / 2),
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [showFrameManager]);

  useEffect(() => {
    if (!popOutDragState) {
      return;
    }

    const activeDragState = popOutDragState;

    function handlePopOutPointerMove(event: globalThis.PointerEvent) {
      const pitchSection = pitchSectionRef.current;

      if (!pitchSection) {
        return;
      }

      applyPopOutLayout({ ...popOutLayoutRef.current,
        left: activeDragState.startLeft + event.clientX - activeDragState.startClientX,
        top: activeDragState.startTop + event.clientY - activeDragState.startClientY,
      }, false);
    }

    function handlePopOutPointerUp() {
      applyPopOutLayout(popOutLayoutRef.current);
      setPopOutDragState(null);
    }

    window.addEventListener("pointermove", handlePopOutPointerMove);
    window.addEventListener("pointerup", handlePopOutPointerUp);
    window.addEventListener("pointercancel", handlePopOutPointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePopOutPointerMove);
      window.removeEventListener("pointerup", handlePopOutPointerUp);
      window.removeEventListener("pointercancel", handlePopOutPointerUp);
    };
  }, [popOutDragState]);

  const previousPopOutPitchRect = useRef<DOMRect | null>(null);
  useEffect(() => {
    if (!isPitchPoppedOut) { previousPopOutPitchRect.current = null; return; }
    const pitch = pitchRef.current;
    if (!pitch) return;
    previousPopOutPitchRect.current = pitch.getBoundingClientRect();
    let previousSize = { ...popOutLayoutRef.current };
    const observer = new ResizeObserver(() => {
      const before = previousPopOutPitchRect.current;
      const after = pitch.getBoundingClientRect();
      previousPopOutPitchRect.current = after;
      const currentSize = popOutLayoutRef.current;
      const layoutResized = previousSize.width !== currentSize.width || previousSize.height !== currentSize.height;
      previousSize = { ...currentSize };
      if (!layoutResized) return;
      if (!before || before.width <= 0 || before.height <= 0 || after.width <= 0 || after.height <= 0) return;
      if (Math.abs(before.width-after.width)<0.5 && Math.abs(before.height-after.height)<0.5) return;
      setPan(current=>({x:current.x*after.width/before.width,y:current.y*after.height/before.height}));
    });
    observer.observe(pitch);
    if (pitchSectionRef.current) observer.observe(pitchSectionRef.current);
    return ()=>observer.disconnect();
  }, [isPitchPoppedOut]);

  useEffect(() => {
    const pitch = pitchRef.current;
    if (!pitch) return;
    const measure = () => {
      const nextWidth = pitch.getBoundingClientRect().width;
      if (nextWidth > 0) {
        setPitchCanvasWidth((previous) => Math.abs(previous - nextWidth) > 0.5 ? nextWidth : previous);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(pitch);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setPan((currentPan) => clampPanToZoom(currentPan, zoom));
    });

    return () => window.cancelAnimationFrame(frame);
  }, [zoom, isPitchPoppedOut]);

  useEffect(() => {
    if (!isPitchPoppedOut) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isPitchPoppedOut]);

  useEffect(() => {
    const controlBar = controlBarRef.current;

    if (!controlBar || !isControlBarPinned) {
      setPinnedControlBarHeight(0);
      return;
    }

    const measuredControlBar = controlBar;

    function updatePinnedControlBarHeight() {
      setPinnedControlBarHeight(
        measuredControlBar.getBoundingClientRect().height,
      );
    }

    updatePinnedControlBarHeight();

    const resizeObserver = new ResizeObserver(updatePinnedControlBarHeight);
    resizeObserver.observe(measuredControlBar);
    window.addEventListener("resize", updatePinnedControlBarHeight);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updatePinnedControlBarHeight);
    };
  }, [isControlBarPinned, showActivityTabs]);

  useEffect(() => {
    if (isPitchPoppedOut) {
      setDockedPitchControls({ isDocked: false, left: 0, width: 0, top: 0 });
      return;
    }

    function updateDockedPitchControls() {
      const boundary = pitchControlsBoundaryRef.current;

      if (!boundary) {
        return;
      }

      const rect = boundary.getBoundingClientRect();
      const headerBottom = document.querySelector(".ab3-app-header")?.getBoundingClientRect().bottom ?? 72;
      const dockTop = Math.max(0, headerBottom, isControlBarPinned ? (controlBarRef.current?.getBoundingClientRect().bottom ?? 0) : 0) + 8;
      const isDocked = rect.top < dockTop && rect.bottom > dockTop;

      setDockedPitchControls({
        isDocked,
        left: rect.left,
        width: rect.width,
        top: dockTop,
      });
    }

    updateDockedPitchControls();
    window.addEventListener("scroll", updateDockedPitchControls, { passive: true, capture: true });
    window.addEventListener("resize", updateDockedPitchControls);
    const observer = new ResizeObserver(updateDockedPitchControls);
    if (pitchControlsBoundaryRef.current) observer.observe(pitchControlsBoundaryRef.current);

    return () => {
      window.removeEventListener("scroll", updateDockedPitchControls, true);
      window.removeEventListener("resize", updateDockedPitchControls);
      observer.disconnect();
    };
  }, [isControlBarPinned, isPitchPoppedOut, pinnedControlBarHeight]);

  useEffect(() => {
    setFrames((currentFrames) =>
      currentFrames.map((frame) =>
        frame.id === activeFrameId
          ? {
              ...frame,
              objects: deepCopyObjects(objects),
              lines: deepCopyLines(lines),
            }
          : frame,
      ),
    );
  }, [activeFrameId, objects, lines]);

  useEffect(() => {
    try {
      const savedValue = window.localStorage.getItem(USER_CREATOR_SETTINGS_KEY);

      if (savedValue) {
        const savedSettings = JSON.parse(
          savedValue,
        ) as Partial<PersistedCreatorUserSettings>;

        if (typeof savedSettings.toolbarOnLeft === "boolean") {
          setIsToolbarOnLeft(savedSettings.toolbarOnLeft);
        } else {
          const isDesktopDevice =
            window.matchMedia("(min-width: 1024px)").matches &&
            window.matchMedia("(hover: hover) and (pointer: fine)").matches;

          setIsToolbarOnLeft(isDesktopDevice);
        }

        setAddElementsToPreviousSlides(savedSettings.addElementsToPreviousSlides !== false);

        if (typeof savedSettings.showAnimationDurations === "boolean") {
          setShowAnimationDurations(savedSettings.showAnimationDurations);
        }

        if (
          typeof savedSettings.defaultFrameDurationMs === "number" &&
          Number.isFinite(savedSettings.defaultFrameDurationMs)
        ) {
          setDefaultFrameDurationMs(
            clamp(savedSettings.defaultFrameDurationMs, 250, 10000),
          );
        }

        if (!initialActivity && !draftActivity) {
          if (isPitchBackground(savedSettings.selectedPitchBackground)) {
            setSelectedPitchBackground(savedSettings.selectedPitchBackground);
          }

          if (isPlayerDisplayMode(savedSettings.playerDisplayMode)) {
            setPlayerDisplayMode(savedSettings.playerDisplayMode);
          }

          if (typeof savedSettings.team1Color === "string") {
            setTeam1Color(savedSettings.team1Color);
          }

          if (typeof savedSettings.team2Color === "string") {
            setTeam2Color(savedSettings.team2Color);
          }

          if (typeof savedSettings.playerTextColor === "string") {
            setPlayerTextColor(savedSettings.playerTextColor);
          }

          if (isPlayerShape(savedSettings.team1Shape)) {
            setTeam1Shape(savedSettings.team1Shape);
          }

          if (isPlayerShape(savedSettings.team2Shape)) {
            setTeam2Shape(savedSettings.team2Shape);
          }

          if (typeof savedSettings.coneColor === "string") {
            setConeColor(savedSettings.coneColor);
          }

          if (typeof savedSettings.lineColor === "string") {
            setLineColor(savedSettings.lineColor);
          }

          if (
            typeof savedSettings.lineWidth === "number" &&
            Number.isFinite(savedSettings.lineWidth)
          ) {
            setLineWidth(clamp(savedSettings.lineWidth, 1, 12));
          }

          if (typeof savedSettings.snapToLines === "boolean") {
            setIsSnapToLines(savedSettings.snapToLines);
          }

          if (typeof savedSettings.straightGuideEnabled === "boolean") {
            setIsStraightGuideEnabled(savedSettings.straightGuideEnabled);
          }

          if (
            typeof savedSettings.playerDefaultSize === "number" &&
            Number.isFinite(savedSettings.playerDefaultSize)
          ) {
            setPlayerDefaultSize(
              clamp(savedSettings.playerDefaultSize, 12, 72),
            );
          }

          if (
            typeof savedSettings.coneDefaultSize === "number" &&
            Number.isFinite(savedSettings.coneDefaultSize)
          ) {
            setConeDefaultSize(clamp(savedSettings.coneDefaultSize, 8, 52));
          }

          if (
            typeof savedSettings.mannequinDefaultSize === "number" &&
            Number.isFinite(savedSettings.mannequinDefaultSize)
          ) {
            setMannequinDefaultSize(
              clamp(savedSettings.mannequinDefaultSize, 12, 110),
            );
          }

          if (
            typeof savedSettings.ballDefaultSize === "number" &&
            Number.isFinite(savedSettings.ballDefaultSize)
          ) {
            setBallDefaultSize(clamp(savedSettings.ballDefaultSize, 14, 64));
          }
        }
      } else {
        const isDesktopDevice =
          window.matchMedia("(min-width: 1024px)").matches &&
          window.matchMedia("(hover: hover) and (pointer: fine)").matches;

        setIsToolbarOnLeft(isDesktopDevice);
      }
    } catch (error) {
      console.error("Unable to load saved Activity Creator settings.", error);
    } finally {
      setHasLoadedUserSettings(true);
    }
  }, [initialActivity, draftActivity]);

  useEffect(() => {
    if (!hasLoadedUserSettings) {
      return;
    }

    const settingsToSave: PersistedCreatorUserSettings = {
      toolbarOnLeft: isToolbarOnLeft,
      showAnimationDurations,
      addElementsToPreviousSlides,
      defaultFrameDurationMs,
      selectedPitchBackground,
      playerDisplayMode,
      team1Color,
      team2Color,
      playerTextColor,
      team1Shape,
      team2Shape,
      coneColor,
      lineColor,
      lineWidth,
      snapToLines: isSnapToLines,
      straightGuideEnabled: isStraightGuideEnabled,
      playerDefaultSize,
      coneDefaultSize,
      mannequinDefaultSize,
      ballDefaultSize,
    };

    window.localStorage.setItem(
      USER_CREATOR_SETTINGS_KEY,
      JSON.stringify(settingsToSave),
    );
  }, [
    isToolbarOnLeft,
    showAnimationDurations,
    addElementsToPreviousSlides,
    defaultFrameDurationMs,
    selectedPitchBackground,
    playerDisplayMode,
    team1Color,
    team2Color,
    playerTextColor,
    team1Shape,
    team2Shape,
    coneColor,
    lineColor,
    lineWidth,
    isSnapToLines,
    isStraightGuideEnabled,
    playerDefaultSize,
    coneDefaultSize,
    mannequinDefaultSize,
    ballDefaultSize,
    hasLoadedUserSettings,
  ]);

  useEffect(() => {
    if (!isPlayingAnimation || frames.length < 2) {
      return;
    }

    const currentFrame = frames[playbackFrameIndex] ?? frames[0];
    const timer = window.setTimeout(
      () => {
        const isLastFrame = playbackFrameIndex >= frames.length - 1;

        if (isLastFrame) {
          const lastFrame = frames[frames.length - 1];
          if (lastFrame.id !== activeFrameId) {
            setUndoStack([]);
            setRedoStack([]);
          }
          setActiveFrameId(lastFrame.id);
          setObjects(deepCopyObjects(lastFrame.objects));
          setLines(deepCopyLines(lastFrame.lines));
          setPlaybackFrameIndex(0);
          setIsPlayingAnimation(false);
          return;
        }

        setPlaybackFrameIndex((currentIndex) => currentIndex + 1);
      },
      Math.max(250, currentFrame.durationMs),
    );

    return () => window.clearTimeout(timer);
  }, [isPlayingAnimation, playbackFrameIndex, frames, activeFrameId]);

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) {
        return false;
      }

      return Boolean(
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="textbox"]',
        ),
      );
    }

    function handleObjectSelectionKeyboard(event: KeyboardEvent) {
      if (isTypingTarget(event.target) || isSavePanelOpen) {
        return;
      }

      if(event.key === "Escape") {
        clearArea(); setSelectedLineId(null); setSelectedObjectId(null); groupDrag.current = null; return;
      }
      const isSelectAll =
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a";

      if (isSelectAll) {
        event.preventDefault();
        setSelectedObjectIds(objects.map((object) => object.id));
        setSelectedShapeIds(lines.map((line) => line.id));
        setSelectedObjectId(null);
        setSelectedLineId(null);
        setMessage(
          objects.length + lines.length === 1
            ? "1 item selected."
            : `${objects.length + lines.length} items selected.`,
        );
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        (selectedObjectIds.length > 0 || selectedShapeIds.length > 0)
      ) {
        event.preventDefault();
        saveHistorySnapshot();

        const selectedIds = new Set(selectedObjectIds);
        const shapeIds = new Set(selectedShapeIds);

        setLines((currentLines) => currentLines.filter((line) => !shapeIds.has(line.id)));
        setObjects((currentObjects) =>
          currentObjects.filter((object) => !selectedIds.has(object.id)),
        );
        setSelectedObjectIds([]);
        setSelectedShapeIds([]);
        setAreaBox(null);
        setSelectedLineId(null);
        setSelectedObjectId(null);
        setDraggingObjectId(null);
        setMessage(
          selectedIds.size + shapeIds.size === 1
            ? "Item deleted."
            : `${selectedIds.size + shapeIds.size} items deleted.`,
        );
      }
    }

    window.addEventListener("keydown", handleObjectSelectionKeyboard);

    return () => {
      window.removeEventListener("keydown", handleObjectSelectionKeyboard);
    };
  }, [isSavePanelOpen, objects, lines, selectedObjectIds, selectedShapeIds, areaMode]);

  function isObjectSelected(objectId: string) {
    return !areaMode && selectedObjectIds.includes(objectId);
  }

  function selectObject(objectId: string, addToSelection: boolean) {
    if (addToSelection) {
      setSelectedObjectIds((currentIds) =>
        currentIds.includes(objectId)
          ? currentIds.filter((id) => id !== objectId)
          : [...currentIds, objectId],
      );
      setSelectedObjectId(null);
      return;
    }

    setSelectedShapeIds([]);
    setSelectedObjectIds([objectId]);
    setSelectedObjectId(objectId);
  }

  const selectedObject =
    objects.find((object) => object.id === selectedObjectId) ?? null;

  const playerCount = useMemo(() => {
    return objects.filter(
      (object) => object.type === "team1" || object.type === "team2",
    ).length;
  }, [objects]);

  const mobileVisibleTools =
    mobileToolGroup === "objects"
      ? tools.filter((tool) => objectToolTypes.includes(tool.type))
      : mobileToolGroup === "draw"
        ? tools.filter((tool) => drawToolTypes.includes(tool.type))
        : [];

  const creatorState = useMemo<ActivityCreatorState>(
    () => ({
      schemaVersion: 3,
      sourcePlatform,
      clientActivityId,
      pitch: {
        background: selectedPitchBackground,
        zoom: pageViewportBeforePopOut.current?.zoom ?? zoom,
        offsetX: pageViewportBeforePopOut.current?.pan.x ?? pan.x,
        offsetY: pageViewportBeforePopOut.current?.pan.y ?? pan.y,
        rotationDegrees: pitchRotationDegrees,
        pitchAssetVersion,
        coordinateSystem: pitchCoordinateSystem,

        // Save the exact editor viewport dimensions used when these CSS-pixel
        // pan offsets were created. Animation export needs these values to
        // reproduce the same framing on its fixed 600 × 800 canvas.
        viewportWidth:
          sourcePlatform === "ios" && sourceViewportWidth
            ? sourceViewportWidth
            : (pageViewportBeforePopOut.current?.width ?? pitchRef.current?.getBoundingClientRect().width ?? 1000),
        viewportHeight:
          sourcePlatform === "ios" && sourceViewportHeight
            ? sourceViewportHeight
            : (pageViewportBeforePopOut.current?.height ?? pitchRef.current?.getBoundingClientRect().height ?? 1333.333333),
      } as {
        background: PitchBackgroundType;
        zoom: number;
        offsetX: number;
        offsetY: number;
        rotationDegrees: number;
        pitchAssetVersion: number;
        coordinateSystem: "legacyCanvas" | "canonicalPitchV1";
        viewportWidth: number;
        viewportHeight: number;
      },
      settings: {
        playerDisplayMode,
        team1DefaultColor: cssToColorObject(team1Color),
        team2DefaultColor: cssToColorObject(team2Color),
        team1DefaultShape: team1Shape,
        team2DefaultShape: team2Shape,
        playerTextDefaultColor: cssToColorObject(playerTextColor),
        coneDefaultColor: cssToColorObject(coneColor),
        playerDefaultSize,
        coneDefaultSize,
        logoSize: 74,
        lineDefaultWidth: lineWidth,
        defaultFrameDurationMs,
      },
      activeFrameId,
      frames: frames.map((frame) => {
        const frameObjects =
          frame.id === activeFrameId ? objects : frame.objects;
        const frameLines = frame.id === activeFrameId ? lines : frame.lines;

        return {
          id: frame.id,
          name: frame.name,
          durationMs: frame.durationMs,
          objects: frameObjects.map((object) => ({
            id: object.id,
            type: object.type,
            x: clamp(object.x, 0, 100) / 100,
            y: clamp(object.y, 0, 100) / 100,
            label: object.label,
            playerName: object.playerName,
            rotation: object.rotation,
            fillColor: object.fillColor,
            textColor: object.textColor,
            number: object.label,
            name: object.playerName,
            size: object.size,
            nameFontSize: object.nameFontSize,
            playerShape: object.playerShape,
            playerDisplayModeOverride: object.playerDisplayModeOverride,
            textContent: object.textContent,
            fontSize: object.fontSize,
            rotationDegrees: object.rotation,
          })),
          lines: frameLines.map((line) => ({
            id: line.id,
            points: line.points.map((point) => ({
              x: clamp(point.x, 0, 100) / 100,
              y: clamp(point.y, 0, 100) / 100,
            })),
            dashed: line.dashed,
            arrow: line.arrow,
            isDashed: line.dashed,
            isArrow: line.arrow,
            color: line.color,
            lineWidth: line.lineWidth,
            lineStyle: line.lineStyle,
            fillColor: line.fillColor == null ? null : cssToColorObject(line.fillColor),
        stripedFill: line.stripedFill === true,
          isLocked: line.isLocked === true,
          })),
        };
      }),
      // Keep the active tab mirrored at the top level for older clients.
      objects: objects.map((object) => ({
        id: object.id,
        type: object.type,
        x: clamp(object.x, 0, 100) / 100,
        y: clamp(object.y, 0, 100) / 100,
        label: object.label,
        playerName: object.playerName,
        rotation: object.rotation,
        fillColor: object.fillColor,
        textColor: object.textColor,
        number: object.label,
        name: object.playerName,
        size: object.size,
        nameFontSize: object.nameFontSize,
        playerShape: object.playerShape,
        playerDisplayModeOverride: object.playerDisplayModeOverride,
        textContent: object.textContent,
        fontSize: object.fontSize,
        rotationDegrees: object.rotation,
      })),
      lines: lines.map((line) => ({
        id: line.id,
        points: line.points.map((point) => ({
          x: clamp(point.x, 0, 100) / 100,
          y: clamp(point.y, 0, 100) / 100,
        })),
        dashed: line.dashed,
        arrow: line.arrow,
        isDashed: line.dashed,
        isArrow: line.arrow,
        color: line.color,
        lineWidth: line.lineWidth,
        lineStyle: line.lineStyle,
        fillColor: line.fillColor == null ? null : cssToColorObject(line.fillColor),
        stripedFill: line.stripedFill === true,
          isLocked: line.isLocked === true,
      })),
    }),
    [
      selectedPitchBackground,
      frames,
      activeFrameId,
      objects,
      lines,
      team1Color,
      team2Color,
      playerTextColor,
      team1Shape,
      team2Shape,
      coneColor,
      lineWidth,
      playerDefaultSize,
      coneDefaultSize,
      playerDisplayMode,
      defaultFrameDurationMs,
      isPitchPoppedOut,
      pitchCanvasWidth,
      zoom,
      pan.x,
      pan.y,
      pitchRotationDegrees,
      pitchAssetVersion,
      pitchCoordinateSystem,
      sourcePlatform,
      clientActivityId,
      sourceViewportWidth,
      sourceViewportHeight,
    ],
  );

  const serializedCreatorState = useMemo(
    () => JSON.stringify(creatorState),
    [creatorState],
  );

  const hasUnsavedChanges =
    Boolean(draftActivity) ||
    (savedCreatorStateSnapshotRef.current !== null &&
      serializedCreatorState !== savedCreatorStateSnapshotRef.current);

  useEffect(() => {
    if (
      !hasLoadedUserSettings ||
      savedCreatorStateSnapshotRef.current !== null
    ) {
      return;
    }

    savedCreatorStateSnapshotRef.current = serializedCreatorState;
  }, [hasLoadedUserSettings, serializedCreatorState]);

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedChanges || allowNavigationRef.current) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    }

    function handleDocumentClick(event: MouseEvent) {
      if (!hasUnsavedChanges || allowNavigationRef.current) {
        return;
      }

      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      const link = target.closest("a[href]");

      if (!(link instanceof HTMLAnchorElement)) {
        return;
      }

      if (
        link.target === "_blank" ||
        link.hasAttribute("download") ||
        link.dataset.skipUnsavedWarning === "true"
      ) {
        return;
      }

      const destination = new URL(link.href, window.location.href);
      const current = new URL(window.location.href);

      if (
        destination.origin !== current.origin ||
        destination.href === current.href ||
        (destination.pathname === current.pathname &&
          destination.search === current.search &&
          destination.hash !== current.hash)
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      setPendingNavigationUrl(
        `${destination.pathname}${destination.search}${destination.hash}`,
      );
      setShowUnsavedChangesPrompt(true);
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleDocumentClick, true);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, [hasUnsavedChanges]);

  function continuePendingNavigation() {
    const destination = pendingNavigationUrl;

    setShowUnsavedChangesPrompt(false);
    setPendingNavigationUrl(null);

    if (!destination) {
      return;
    }

    allowNavigationRef.current = true;
    router.push(destination);
  }

  function leaveWithoutSaving() {
    continuePendingNavigation();
  }

  function saveBeforeLeaving() {
    setShowUnsavedChangesPrompt(false);
    setIsSavePanelOpen(true);
  }

  function handleActivitySaved(savedActivity: Activity) {
    savedCreatorStateSnapshotRef.current = serializedCreatorState;
    if (draftActivity && draftKind === "screenshot") {
      // A successfully saved screenshot draft is no longer needed.
      window.sessionStorage.removeItem(SCREENSHOT_DRAFT_KEY);
      window.sessionStorage.removeItem(TRACE_REFERENCE_KEY);
    }

    if (
      planningTeamId &&
      (planningActivityRowId || planningPracticeId) &&
      !initialActivity
    ) {
      allowNavigationRef.current = true;

      const query = new URLSearchParams({
        attachActivityId: savedActivity.id,
      });

      if (planningActivityRowId) {
        query.set("planningActivityRowId", planningActivityRowId);
      }

      if (planningPracticeId) {
        query.set("planningPracticeId", planningPracticeId);
      }

      router.push(
        `/${planningStandalone ? "sessions" : "team-planning"}/${planningTeamId}?${query.toString()}`
      );

      return false;
    }

    if (pendingNavigationUrl) {
      window.setTimeout(() => {
        continuePendingNavigation();
      }, 0);

      return false;
    }

    allowNavigationRef.current = true;
    return true;
  }

  function openFrameManager() {
    setFrameManagerDragState(null);
    setShowFrameManager(true);
  }

  function closeFrameManager() {
    setFrameManagerDragState(null);
    setShowFrameManager(false);
  }

  function startDraggingFrameManager(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }

    const target = event.target as HTMLElement;

    if (target.closest("button, input, select, textarea, a")) {
      return;
    }

    event.preventDefault();

    setFrameManagerDragState({
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLeft: frameManagerPosition.left,
      startTop: frameManagerPosition.top,
    });
  }

  function switchFrame(frameId: string) {
    clearArea();
    if (frameId === activeFrameId) {
      return;
    }

    const targetFrame = frames.find((frame) => frame.id === frameId);
    if (!targetFrame) {
      return;
    }

    setIsPlayingAnimation(false);
    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setActiveLinePoints([]);
    setUndoStack([]);
    setRedoStack([]);
    setActiveFrameId(frameId);
    setObjects(deepCopyObjects(targetFrame.objects));
    setLines(deepCopyLines(targetFrame.lines));
  }

  function addFrame() {
    const sourceFrame = frames[frames.length - 1] ?? {
      id: activeFrameId,
      name: "Tab 1",
      durationMs: defaultFrameDurationMs,
      objects,
      lines,
    };
    const sourceObjects =
      sourceFrame.id === activeFrameId ? objects : sourceFrame.objects;
    const sourceLines =
      sourceFrame.id === activeFrameId ? lines : sourceFrame.lines;
    const nextFrame: ActivityFrame = {
      id: makeId(),
      name: `Tab ${frames.length + 1}`,
      durationMs: defaultFrameDurationMs,
      objects: deepCopyObjects(sourceObjects),
      lines: deepCopyLines(sourceLines),
    };

    setFrames((currentFrames) => [...currentFrames, nextFrame]);
    setActiveFrameId(nextFrame.id);
    setObjects(deepCopyObjects(nextFrame.objects));
    setLines(deepCopyLines(nextFrame.lines));
    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setUndoStack([]);
    setRedoStack([]);
    setMessage(`${nextFrame.name} created from the most recent tab.`);
  }

  function renameFrame(frameId: string) {
    const frame = frames.find((candidate) => candidate.id === frameId);
    if (!frame) return;
    const nextName = window.prompt("Tab name", frame.name)?.trim();
    if (!nextName) return;
    setFrames((currentFrames) =>
      currentFrames.map((candidate) =>
        candidate.id === frameId ? { ...candidate, name: nextName } : candidate,
      ),
    );
  }

  function duplicateFrame(frameId: string) {
    const frameIndex = frames.findIndex((frame) => frame.id === frameId);
    if (frameIndex < 0) return;

    const sourceFrame = frames[frameIndex];
    const sourceObjects =
      sourceFrame.id === activeFrameId ? objects : sourceFrame.objects;
    const sourceLines =
      sourceFrame.id === activeFrameId ? lines : sourceFrame.lines;
    const duplicate: ActivityFrame = {
      id: makeId(),
      name: `Tab ${frames.length + 1}`,
      durationMs: sourceFrame.durationMs,
      objects: deepCopyObjects(sourceObjects),
      lines: deepCopyLines(sourceLines),
    };

    setFrames((currentFrames) => {
      const nextFrames = [...currentFrames];
      nextFrames.splice(frameIndex + 1, 0, duplicate);
      return nextFrames;
    });
    setActiveFrameId(duplicate.id);
    setObjects(deepCopyObjects(duplicate.objects));
    setLines(deepCopyLines(duplicate.lines));
    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setUndoStack([]);
    setRedoStack([]);
    setMessage(`${duplicate.name} duplicated from ${sourceFrame.name}.`);
  }

  function moveFrame(frameId: string, offset: -1 | 1) {
    setFrames((currentFrames) => {
      const currentIndex = currentFrames.findIndex(
        (frame) => frame.id === frameId,
      );
      const destinationIndex = currentIndex + offset;

      if (
        currentIndex < 0 ||
        destinationIndex < 0 ||
        destinationIndex >= currentFrames.length
      ) {
        return currentFrames;
      }

      const nextFrames = [...currentFrames];
      const [movedFrame] = nextFrames.splice(currentIndex, 1);
      nextFrames.splice(destinationIndex, 0, movedFrame);
      return nextFrames;
    });
  }

  function deleteFrame(frameId: string) {
    if (frames.length <= 1) {
      setMessage("An activity must have at least one tab.");
      return;
    }
    if (!window.confirm("Delete this tab?")) return;

    const frameIndex = frames.findIndex((frame) => frame.id === frameId);
    const nextFrames = frames.filter((frame) => frame.id !== frameId);
    setFrames(nextFrames);

    if (frameId === activeFrameId) {
      const nextFrame =
        nextFrames[Math.max(0, frameIndex - 1)] ?? nextFrames[0];
      setActiveFrameId(nextFrame.id);
      setObjects(deepCopyObjects(nextFrame.objects));
      setLines(deepCopyLines(nextFrame.lines));
      setSelectedObjectId(null);
      setSelectedObjectIds([]);
      setUndoStack([]);
      setRedoStack([]);
    }
  }

  function updateFrameDuration(frameId: string, durationMs: number) {
    setFrames((currentFrames) =>
      currentFrames.map((frame) =>
        frame.id === frameId
          ? { ...frame, durationMs: clamp(durationMs, 250, 10000) }
          : frame,
      ),
    );
  }

  function toggleAnimationPlayback() {
    clearArea();
    if (frames.length < 2) {
      setMessage("Create at least two tabs before playing the animation.");
      return;
    }
    setPlaybackFrameIndex(0);
    setSelectedObjectId(null);
    setIsPlayingAnimation((current) => !current);
  }

  function openPitchPopOut() {
    const previousPitchRect = pitchRef.current?.getBoundingClientRect();
    pageViewportBeforePopOut.current = {
      zoom, pan: { ...pan }, isFitView, canvasWidth: zoomAreaCanvasWidth,
      width: previousPitchRect?.width || 1000,
      height: previousPitchRect?.height || 1333.333333,
    };

    normalWorkspaceWidth.current = pitchSectionRef.current?.getBoundingClientRect().width || 1000;
    let layout = defaultPopOutLayout();
    try {
      const raw = window.localStorage.getItem(PITCH_POPOUT_LAYOUT_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if ([saved.left, saved.top, saved.width, saved.height].every(v => typeof v === 'number' && Number.isFinite(v)) && saved.width > 0 && saved.height > 0) layout = saved;
      }
    } catch { /* Use default layout. */ }
    applyPopOutLayout(layout, false);
    setPopOutToolbarTop(0);
    setPopOutDragState(null);
    setIsPitchPoppedOut(true);
    fitPitchToScreen();
  }

  function startDraggingPitchPopOut(event: PointerEvent<HTMLDivElement>) {
    if (!isPitchPoppedOut || event.button !== 0) {
      return;
    }

    event.preventDefault();

    setPopOutDragState({
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLeft: popOutPosition.left,
      startTop: popOutPosition.top,
    });
  }

  function returnPitchToPage() {
    const original = pageViewportBeforePopOut.current;
    const pitchSection = pitchSectionRef.current;

    if (pitchSection) {
      // A resized pop-out can retain an internal scroll offset. Clear it before
      // restoring the normal page layout so the pitch does not return shifted.
      pitchSection.scrollLeft = 0;
      pitchSection.scrollTop = 0;
      pitchSection.style.width = "";
      pitchSection.style.height = "";
    }

    setPopOutDragState(null);
    setPopOutResizeState(null);
    setPopOutToolbarTop(0);
    setIsPitchPoppedOut(false);

    zoomRequestId.current++;
    setZoomPercentDraft(null);
    setIsZoomAreaMode(false);
    setIsPanMode(false);
    setZoomAreaRect(null);
    setPanState(null);
    if (original) {
      setIsFitView(original.isFitView);
      setZoomAreaCanvasWidth(original.canvasWidth);
      setZoom(original.zoom);
      setPan(original.pan);
    }
    pageViewportBeforePopOut.current = null;

    // Reset once more after React applies the non-pop-out layout.
    window.requestAnimationFrame(() => {
      const restoredPitchSection = pitchSectionRef.current;

      if (restoredPitchSection) {
        restoredPitchSection.scrollLeft = 0;
        restoredPitchSection.scrollTop = 0;
      }
    });
  }

  function openSavePanel() {
    clearArea();
    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setActiveLinePoints([]);
    setPendingNavigationUrl(null);
    setIsMetadataFormDirty(false);
    setShowMetadataCloseWarning(false);
    setIsSavePanelOpen(true);
  }

  function closeSavePanel() {
    if (isMetadataFormDirty) {
      setShowMetadataCloseWarning(true);
      return;
    }

    setIsSavePanelOpen(false);
    setPendingNavigationUrl(null);
    setShowMetadataCloseWarning(false);
  }

  function closeSavePanelWithoutUpdating() {
    setIsMetadataFormDirty(false);
    setShowMetadataCloseWarning(false);
    setIsSavePanelOpen(false);
    setPendingNavigationUrl(null);
  }

  async function waitForNextPaint() {
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => resolve());
      });
    });
  }

  async function waitForImagesToLoad(element: HTMLElement) {
    const images = Array.from(element.querySelectorAll("img"));

    await Promise.all(
      images.map(async (image) => {
        if (!image.complete || image.naturalWidth === 0) {
          await new Promise<void>((resolve) => {
            image.onload = () => resolve();
            image.onerror = () => resolve();
          });
        }

        if (typeof image.decode === "function") {
          try {
            await image.decode();
          } catch {
            // If decode fails, continue and let html-to-image attempt capture.
          }
        }
      }),
    );
  }

  async function assetPathToDataUrl(assetPath: string) {
    const response = await fetch(assetPath, { cache: "force-cache" });

    if (!response.ok) {
      throw new Error(`Unable to load pitch background: ${assetPath}`);
    }

    const blob = await response.blob();

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
          return;
        }

        reject(new Error("Unable to convert pitch background to data URL."));
      };

      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function waitForImageElement(image: HTMLImageElement) {
    if (!image.complete || image.naturalWidth === 0) {
      await new Promise<void>((resolve) => {
        image.onload = () => resolve();
        image.onerror = () => resolve();
      });
    }

    if (typeof image.decode === "function") {
      try {
        await image.decode();
      } catch {
        // Continue even if decode fails. html-to-image may still capture it.
      }
    }
  }

  async function loadCanvasImage(source: string) {
    const image = new Image();
    const imageSource = source.startsWith("data:")
      ? source
      : await assetPathToDataUrl(source);

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error(`Unable to load image: ${source}`));
      image.src = imageSource;
    });

    if (typeof image.decode === "function") {
      try {
        await image.decode();
      } catch {
        // Continue if decode fails. The image may still be drawable.
      }
    }

    return image;
  }

  // iOS greenBlank uses the bundled blank_green asset rather than the
  // generated 14-stripe pitch. Match that legacy image in both the editor
  // and all newly saved previews, including subsequent web edits.
  const isLegacyIosPitch = sourcePlatform === "ios" && pitchAssetVersion < 2;
  const grassStripeCount = selectedPitchBackground === "greenBlank"
    ? 18
    : isLegacyIosPitch ? 19 : 14;

  // The saved iOS object sizes are point-based, whereas the web editor uses
  // CSS pixels. Keep the source data unchanged and correct only rendering.
  // The preview is captured from this same editor surface on save.
  const iosObjectDisplayScale = sourcePlatform === "ios" ? 1.3 : 1;

  function getPreviewObjectSize(object: PitchObject, canvasWidth: number) {
    // The editor and raster preview use the same canonical pitch-relative
    // object dimensions. Fit/Zoom Area only change the viewport, not sizes
    // stored in the activity JSON.
    return (object.size ?? getDefaultObjectSize(object.type)) *
      (canvasWidth / 1000) * iosObjectDisplayScale;
  }

  function drawPreviewLine(
    context: CanvasRenderingContext2D,
    line: PitchLine,
    canvasWidth: number,
    canvasHeight: number,
  ) {
    if (line.points.length < 2) {
      return;
    }

    context.save();
    const previewLineWidth =
      Math.max(1, line.lineWidth || lineWidth || 4) * (canvasWidth / 1000);

    context.strokeStyle = line.color || lineColor;
    context.lineWidth = previewLineWidth;
    context.lineCap = "round";
    context.lineJoin = "round";

    if (line.dashed) {
      context.setLineDash([previewLineWidth * 2.5, previewLineWidth * 2]);
    }

    context.beginPath();
    if (line.lineStyle === "rectangle" || line.lineStyle === "circle") {
      const a = line.points[0], b = line.points[line.points.length - 1];
      const x = Math.min(a.x, b.x) / 100 * canvasWidth;
      const y = Math.min(a.y, b.y) / 100 * canvasHeight;
      const w = Math.abs(a.x - b.x) / 100 * canvasWidth;
      const h = Math.abs(a.y - b.y) / 100 * canvasHeight;
      if (line.lineStyle === "rectangle") context.rect(x,y,w,h);
      else context.ellipse(x+w/2,y+h/2,Math.max(w/2,0.1),Math.max(h/2,0.1),0,0,Math.PI*2);
      if (line.fillColor) {
        if (line.stripedFill) fillStripedShape(context, line.fillColor, x, y, w, h, canvasWidth, canvasHeight);
        else { context.fillStyle = line.fillColor; context.fill(); }
      }
      context.stroke();
      context.restore();
      return;
    }

    const previewPoints =
      line.lineStyle === "dribble"
        ? getDribblePolylinePoints(line.points)
        : line.points;

    previewPoints.forEach((point, index) => {
      const x = (point.x / 100) * canvasWidth;
      const y = (point.y / 100) * canvasHeight;

      if (index === 0) {
        context.moveTo(x, y);
        return;
      }

      context.lineTo(x, y);
    });

    context.stroke();

    if (
      (line.arrow) &&
      line.points.length >= 2
    ) {
      const arrowPoints =
        line.lineStyle === "dribble"
          ? getDribblePolylinePoints(line.points)
          : line.points;
      const endPoint = arrowPoints[arrowPoints.length - 1];
      const directionStart =
        line.lineStyle === "dribble"
          ? line.points[0]
          : (arrowPoints[arrowPoints.length - 2] ??
            line.points[line.points.length - 2]);
      const underlyingEnd = line.points[line.points.length - 1];
      const endX = (endPoint.x / 100) * canvasWidth;
      const endY = (endPoint.y / 100) * canvasHeight;
      const startX = (directionStart.x / 100) * canvasWidth;
      const startY = (directionStart.y / 100) * canvasHeight;
      const underlyingEndX = (underlyingEnd.x / 100) * canvasWidth;
      const underlyingEndY = (underlyingEnd.y / 100) * canvasHeight;
      const angle = Math.atan2(
        underlyingEndY - startY,
        underlyingEndX - startX,
      );
      // The entire pitch is scaled by zoom during preview/export. Counter-scale
      // the arrowhead geometry so its visible size stays consistent, matching
      // the iOS Activity Planner behavior.
      const arrowExtension =
        line.lineStyle === "dribble"
          ? canvasWidth * 0.012
          : 0;
      const tipX = endX + arrowExtension * Math.cos(angle);
      const tipY = endY + arrowExtension * Math.sin(angle);
      const arrowLength = canvasWidth * 0.03;
      const arrowAngle = Math.PI / 6;

      context.setLineDash([]);
      context.beginPath();
      if (line.lineStyle === "dribble") {
        context.moveTo(endX, endY);
        context.lineTo(tipX, tipY);
      }
      context.moveTo(
        tipX - arrowLength * Math.cos(angle - arrowAngle),
        tipY - arrowLength * Math.sin(angle - arrowAngle),
      );
      context.lineTo(tipX, tipY);
      context.lineTo(
        tipX - arrowLength * Math.cos(angle + arrowAngle),
        tipY - arrowLength * Math.sin(angle + arrowAngle),
      );
      context.stroke();
    }

    context.restore();
  }

  function drawPreviewPlayerObject(
    context: CanvasRenderingContext2D,
    object: PitchObject,
    canvasWidth: number,
    canvasHeight: number,
  ) {
    const size = getPreviewObjectSize(object, canvasWidth);
    const x = (object.x / 100) * canvasWidth;
    const y = (object.y / 100) * canvasHeight;
    const fillColor =
      object.fillColor ?? (object.type === "team1" ? team1Color : team2Color);

    context.save();
    context.beginPath();

    const shape =
      object.playerShape ?? (object.type === "team1" ? team1Shape : team2Shape);

    if (shape === "triangle") {
      context.moveTo(x, y - size / 2);
      context.lineTo(x + size / 2, y + size / 2);
      context.lineTo(x - size / 2, y + size / 2);
      context.closePath();
    } else if (shape === "square") {
      context.rect(x - size / 2, y - size / 2, size, size);
    } else if (shape === "diamond") {
      context.moveTo(x, y - size / 2);
      context.lineTo(x + size / 2, y);
      context.lineTo(x, y + size / 2);
      context.lineTo(x - size / 2, y);
      context.closePath();
    } else {
      context.arc(x, y, size / 2, 0, Math.PI * 2);
    }

    context.fillStyle = fillColor;
    context.fill();
    context.lineWidth = Math.max(2, canvasWidth * 0.0025);
    context.strokeStyle = "#000000";
    context.stroke();

    const effectiveDisplayMode =
      object.playerDisplayModeOverride ?? playerDisplayMode;
    const shouldShowNumber =
      effectiveDisplayMode === "number" || effectiveDisplayMode === "both";
    const shouldShowName =
      effectiveDisplayMode === "name" || effectiveDisplayMode === "both";

    if (shouldShowNumber && object.label) {
      context.fillStyle = object.textColor ?? playerTextColor;
      context.font = `700 ${Math.max(10, size * 0.42)}px Arial`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(object.label, x, y + size * 0.02);
    }

    const displayName = object.playerName?.trim();

    if (shouldShowName && displayName) {
      const fontSize = Math.max(9, size * 0.3);
      context.font = `700 ${fontSize}px Arial`;
      context.textAlign = "center";
      context.textBaseline = "middle";

      const textMetrics = context.measureText(displayName);
      const labelWidth = textMetrics.width + 8;
      const labelHeight = fontSize + 6;
      const labelX = x - labelWidth / 2;
      const labelY = y + size / 2 + 5;

      context.fillStyle = "rgba(255, 255, 255, 0.88)";
      context.fillRect(labelX, labelY, labelWidth, labelHeight);
      context.fillStyle = "#0f172a";
      context.fillText(displayName, x, labelY + labelHeight / 2);
    }

    context.restore();
  }

  function drawPreviewConeObject(
    context: CanvasRenderingContext2D,
    object: PitchObject,
    canvasWidth: number,
    canvasHeight: number,
  ) {
    const size = getPreviewObjectSize(object, canvasWidth);
    const x = (object.x / 100) * canvasWidth;
    const y = (object.y / 100) * canvasHeight;
    const fillColor = object.fillColor ?? coneColor;

    context.save();

    // Outer cone circle
    context.beginPath();
    context.arc(x, y, size / 2, 0, Math.PI * 2);
    context.fillStyle = fillColor;
    context.fill();

    context.strokeStyle = "#000000";
    context.lineWidth = Math.max(2, canvasWidth * 0.0025);
    context.stroke();

    // Inner white circle, matching ConeIcon
    context.beginPath();
    context.arc(x, y, size * 0.175, 0, Math.PI * 2);
    context.fillStyle = "#ffffff";
    context.fill();

    context.restore();
  }

  function drawPreviewTextBoxObject(
    context: CanvasRenderingContext2D,
    object: PitchObject,
    canvasWidth: number,
    canvasHeight: number,
  ) {
    const width = getPreviewObjectSize(object, canvasWidth);
    const x = (object.x / 100) * canvasWidth;
    const y = (object.y / 100) * canvasHeight;
    const fontSize = Math.max(10, object.fontSize ?? 20) * (canvasWidth / 1000);
    const lineHeight = fontSize * 1.22;
    const rawText = object.textContent?.trim() || "Text";
    const maxTextWidth = Math.max(width - 18, 40);

    context.save();
    context.font = `700 ${fontSize}px Arial`;
    context.textAlign = "center";
    context.textBaseline = "middle";

    const wrappedLines = rawText
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .split("\n")
      .flatMap((paragraph) => {
        const words = paragraph.split(/\s+/).filter(Boolean);

        if (words.length === 0) {
          return [""];
        }

        const linesForParagraph: string[] = [];
        let currentLine = "";

        words.forEach((word) => {
          const nextLine = currentLine ? `${currentLine} ${word}` : word;

          if (
            context.measureText(nextLine).width <= maxTextWidth ||
            !currentLine
          ) {
            currentLine = nextLine;
            return;
          }

          linesForParagraph.push(currentLine);
          currentLine = word;
        });

        if (currentLine) {
          linesForParagraph.push(currentLine);
        }

        return linesForParagraph;
      });

    const widestLine = wrappedLines.reduce(
      (currentMax, line) =>
        Math.max(currentMax, context.measureText(line).width),
      0,
    );
    const boxWidth = Math.max(width, widestLine + 18);
    const boxHeight = Math.max(
      lineHeight * wrappedLines.length + 16,
      fontSize + 16,
    );

    context.fillStyle = "rgba(255, 255, 255, 0.72)";
    context.fillRect(x - boxWidth / 2, y - boxHeight / 2, boxWidth, boxHeight);
    context.strokeStyle = "rgba(15, 23, 42, 0.35)";
    context.lineWidth = Math.max(1, canvasWidth * 0.001);
    context.strokeRect(
      x - boxWidth / 2,
      y - boxHeight / 2,
      boxWidth,
      boxHeight,
    );

    context.fillStyle = object.textColor ?? "#111827";

    const firstLineY = y - ((wrappedLines.length - 1) * lineHeight) / 2;

    wrappedLines.forEach((line, index) => {
      context.fillText(line, x, firstLineY + index * lineHeight);
    });

    context.restore();
  }

  async function drawPreviewAssetObject(
    context: CanvasRenderingContext2D,
    object: PitchObject,
    canvasWidth: number,
    canvasHeight: number,
    imageCache: Map<string, HTMLImageElement>,
  ) {
    const assetPath = getAssetForObject(object.type);

    if (!assetPath) {
      return;
    }

    let image = imageCache.get(assetPath);

    if (!image) {
      image = await loadCanvasImage(assetPath);
      imageCache.set(assetPath, image);
    }

    const width = getPreviewObjectSize(object, canvasWidth);
    const height =
      object.type === "mannequin"
        ? width * 1.6
        : object.type === "miniGoal"
          ? width * 0.625
          : object.type === "fullGoal"
            ? width * 0.5
            : width;

    const x = (object.x / 100) * canvasWidth;
    const y = (object.y / 100) * canvasHeight;

    context.save();
    context.translate(x, y);
    context.rotate((object.rotation * Math.PI) / 180);
    context.drawImage(image, -width / 2, -height / 2, width, height);
    context.restore();
  }

  function drawCanonicalPitchBackground(
    context: CanvasRenderingContext2D,
    canvasWidth: number,
    canvasHeight: number,
    background: PitchBackgroundType,
  ) {
    const isTilted =
      background === "pitchGreenTilted" ||
      background === "pitchWhiteTilted";
    const isGreen =
      background === "pitchGreen" ||
      background === "pitchGreenTilted" ||
      background === "greenBlank";
    const isBlank = background === "greenBlank" || background === "whiteBlank";

    const gradient = context.createLinearGradient(0, 0, 0, canvasHeight);

    if (isGreen) {
      gradient.addColorStop(0, "#168807");
      gradient.addColorStop(0.5, "#27c20d");
      gradient.addColorStop(1, "#147506");
    } else {
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(0.5, "#f4f6f8");
      gradient.addColorStop(1, "#ffffff");
    }

    context.fillStyle = gradient;
    context.fillRect(0, 0, canvasWidth, canvasHeight);

    if (isGreen) {
      const stripeCount = grassStripeCount;
      const stripeHeight = canvasHeight / stripeCount;

      for (let index = 0; index < stripeCount; index += 1) {
        context.fillStyle =
          index % 2 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
        context.fillRect(0, index * stripeHeight, canvasWidth, stripeHeight);
      }
    }

    if (isBlank) {
      return;
    }

    const x = (value: number) => (value / 100) * canvasWidth;
    const y = (value: number) => (value / 133.333333) * canvasHeight;

    const lineColor = isGreen ? "#ffffff" : "#111827";

    context.save();
    context.strokeStyle = lineColor;
    context.fillStyle = lineColor;
    context.lineWidth = Math.max(
      3,
      Math.min(canvasWidth, canvasHeight) * 0.0045,
    );
    context.lineCap = "round";
    context.lineJoin = "round";

    if (isTilted) {
      function strokePath(points: Array<[number, number]>, close = false) {
        context.beginPath();
        points.forEach(([pointX, pointY], index) => {
          if (index === 0) {
            context.moveTo(x(pointX), y(pointY));
          } else {
            context.lineTo(x(pointX), y(pointY));
          }
        });
        if (close) context.closePath();
        context.stroke();
      }

      strokePath(
        [
          [18, 7],
          [82, 7],
          [94, 127.333333],
          [6, 127.333333],
        ],
        true,
      );
      strokePath([[12, 66.666667], [88, 66.666667]]);

      context.beginPath();
      context.ellipse(x(50), y(66.666667), x(9.5), y(7.2), 0, 0, Math.PI * 2);
      context.stroke();

      strokePath([[28, 7], [72, 7], [73.5, 23.5], [26.5, 23.5]], true);
      strokePath([[39, 7], [61, 7], [61.5, 14.333333], [38.5, 14.333333]], true);
      strokePath([[24, 108], [76, 108], [78, 127.333333], [22, 127.333333]], true);
      strokePath([[36, 120], [64, 120], [64.5, 127.333333], [35.5, 127.333333]], true);

      context.beginPath();
      context.moveTo(x(43.5), y(23.5));
      context.bezierCurveTo(x(45.8), y(28.1), x(54.2), y(28.1), x(56.5), y(23.5));
      context.stroke();

      context.beginPath();
      context.moveTo(x(41.5), y(108));
      context.bezierCurveTo(x(44), y(101.5), x(56), y(101.5), x(58.5), y(108));
      context.stroke();

      context.beginPath();
      context.moveTo(x(20.8), y(7));
      context.bezierCurveTo(x(20.8), y(8.5), x(19.4), y(9.6), x(17.8), y(9.6));
      context.stroke();

      context.beginPath();
      context.moveTo(x(79.2), y(7));
      context.bezierCurveTo(x(79.2), y(8.5), x(80.6), y(9.6), x(82.2), y(9.6));
      context.stroke();

      context.beginPath();
      context.moveTo(x(8.8), y(127.333333));
      context.bezierCurveTo(
        x(8.8),
        y(125.8),
        x(7.7),
        y(124.5),
        x(6.28),
        y(124.5),
      );
      context.stroke();

      context.beginPath();
      context.moveTo(x(91.2), y(127.333333));
      context.bezierCurveTo(
        x(91.2),
        y(125.8),
        x(92.3),
        y(124.5),
        x(93.72),
        y(124.5),
      );
      context.stroke();

      const tiltedDotRadius = Math.max(3, Math.min(canvasWidth, canvasHeight) * 0.0048);
      for (const [dotX, dotY] of [[50, 66.666667], [50, 18.666667], [50, 114.666667]] as Array<[number, number]>) {
        context.beginPath();
        context.arc(x(dotX), y(dotY), tiltedDotRadius, 0, Math.PI * 2);
        context.fill();
      }

      context.restore();
      return;
    }

    context.strokeRect(x(8), y(6), x(84), y(121.333333));

    context.beginPath();
    context.moveTo(x(8), y(66.666667));
    context.lineTo(x(92), y(66.666667));
    context.stroke();

    context.beginPath();
    context.arc(x(50), y(66.666667), x(9.5), 0, Math.PI * 2);
    context.stroke();

    context.strokeRect(x(26), y(6), x(48), y(19.333333));
    context.strokeRect(x(38), y(6), x(24), y(7.333333));

    context.strokeRect(x(26), y(108), x(48), y(19.333333));
    context.strokeRect(x(38), y(120), x(24), y(7.333333));

    const penaltyArcRadius = x(8.5);
    const penaltyLineDistanceFromSpot = Math.abs(y(25.333333) - y(18.666667));
    const safeArcRatio = Math.min(
      1,
      Math.max(-1, penaltyLineDistanceFromSpot / Math.max(penaltyArcRadius, 1)),
    );
    const arcCutAngle = Math.asin(safeArcRatio);

    // Draw only the portion of each penalty arc that sits outside the penalty area.
    // The start/end angles are calculated from the exact intersection between
    // the circle and the penalty-area line. This keeps web and iOS aligned.
    context.beginPath();
    context.arc(
      x(50),
      y(18.666667),
      penaltyArcRadius,
      arcCutAngle,
      Math.PI - arcCutAngle,
    );
    context.stroke();

    context.beginPath();
    context.arc(
      x(50),
      y(114.666667),
      penaltyArcRadius,
      Math.PI + arcCutAngle,
      Math.PI * 2 - arcCutAngle,
    );
    context.stroke();

    const cornerRadius = x(2.8);

    context.beginPath();
    context.arc(x(8), y(6), cornerRadius, 0, Math.PI / 2);
    context.stroke();

    context.beginPath();
    context.arc(x(92), y(6), cornerRadius, Math.PI / 2, Math.PI);
    context.stroke();

    context.beginPath();
    context.arc(
      x(8),
      y(127.333333),
      cornerRadius,
      (3 * Math.PI) / 2,
      Math.PI * 2,
    );
    context.stroke();

    context.beginPath();
    context.arc(x(92), y(127.333333), cornerRadius, Math.PI, (3 * Math.PI) / 2);
    context.stroke();

    const dotRadius = Math.max(3, Math.min(canvasWidth, canvasHeight) * 0.0048);

    function drawDot(cx: number, cy: number) {
      context.beginPath();
      context.arc(x(cx), y(cy), dotRadius, 0, Math.PI * 2);
      context.fill();
    }

    drawDot(50, 66.666667);
    drawDot(50, 18.666667);
    drawDot(50, 114.666667);

    context.restore();
  }

  async function getCreatorPreviewDataUrl() {
    // Capture the actual editor pitch when it displays the saved preview frame.
    // This avoids duplicating marker-sizing, pitch stripes, and transform logic
    // in a separate canvas renderer (which previously differed from the editor).
    const firstFrame = frames[0];
    const pitchElement = pitchRef.current;
    if (!pageViewportBeforePopOut.current && pitchElement && (!firstFrame || firstFrame.id === activeFrameId) && !isPlayingAnimation) {
      const rect = pitchElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        try {
          await waitForNextPaint();
          await waitForImagesToLoad(pitchElement);
          return await toPng(pitchElement, {
            backgroundColor: "#ffffff",
            pixelRatio: 1200 / rect.width,
            cacheBust: true,
            filter: (node: Node) => !(node instanceof Element && node.getAttribute("data-preview-exclude") === "true"),
          });
        } catch (error) {
          console.warn("Editor-accurate preview capture failed; using canvas fallback.", error);
        }
      }
    }

    // Fallback for cases where an animation's first frame is not active.
    const renderCanvas = document.createElement("canvas");
    const context = renderCanvas.getContext("2d");

    if (!context) {
      return undefined;
    }

    const canvasWidth = 1200;
    const canvasHeight = 1600;

    renderCanvas.width = canvasWidth;
    renderCanvas.height = canvasHeight;

    const editorPitchRect = pitchRef.current?.getBoundingClientRect();
    const original = pageViewportBeforePopOut.current;
    const editorPitchWidth = original?.width || editorPitchRect?.width || canvasWidth;
    const editorPitchHeight = original?.height || editorPitchRect?.height || canvasHeight;
    const previewZoom = original?.zoom ?? zoom;
    const previewPan = original?.pan ?? pan;

    // Pan is stored in on-screen CSS pixels. Scale it to the fixed export
    // canvas so the preview uses the same visible pitch framing as the editor.
    const exportPanX = previewPan.x * (canvasWidth / editorPitchWidth);
    const exportPanY = previewPan.y * (canvasHeight / editorPitchHeight);

    const previewLines =
      firstFrame?.id === activeFrameId ? lines : (firstFrame?.lines ?? lines);
    const previewObjects =
      firstFrame?.id === activeFrameId
        ? objects
        : (firstFrame?.objects ?? objects);

    // Match the editor exactly: the background, lines, and objects all share
    // one top-left anchored transform layer.
    context.save();
    context.translate(exportPanX, exportPanY);
    context.rotate((pitchRotationDegrees * Math.PI) / 180);
    context.scale(previewZoom, previewZoom);

    if (selectedPitchBackground === "greenBlank") {
      const pitchImage = await loadCanvasImage("/activity-assets/green_blank_ios.png");
      // Equivalent to SwiftUI scaledToFill / CSS object-cover.
      const scale = Math.max(canvasWidth / pitchImage.width, canvasHeight / pitchImage.height);
      const imageWidth = pitchImage.width * scale;
      const imageHeight = pitchImage.height * scale;
      context.drawImage(
        pitchImage,
        (canvasWidth - imageWidth) / 2,
        (canvasHeight - imageHeight) / 2,
        imageWidth,
        imageHeight,
      );
    } else {
      drawCanonicalPitchBackground(
        context,
        canvasWidth,
        canvasHeight,
        selectedPitchBackground,
      );
    }

    previewLines.forEach((line) => {
      drawPreviewLine(context, line, canvasWidth, canvasHeight);
    });

    const imageCache = new Map<string, HTMLImageElement>();

    for (const object of previewObjects) {
      if (object.type === "team1" || object.type === "team2") {
        drawPreviewPlayerObject(context, object, canvasWidth, canvasHeight);
      } else if (object.type === "cone") {
        drawPreviewConeObject(context, object, canvasWidth, canvasHeight);
      } else if (object.type === "textBox") {
        drawPreviewTextBoxObject(context, object, canvasWidth, canvasHeight);
      } else {
        await drawPreviewAssetObject(
          context,
          object,
          canvasWidth,
          canvasHeight,
          imageCache,
        );
      }
    }

    context.restore();

    // The editor viewport remains 3:4 even when the pitch is panned upward.
    // Determine the transformed pitch's lowest visible edge and crop the saved
    // preview there so the empty white area below the pitch is not exported.
    const rotationRadians = (pitchRotationDegrees * Math.PI) / 180;
    const scaledWidth = canvasWidth * previewZoom;
    const scaledHeight = canvasHeight * previewZoom;
    const transformedCorners = [
      { x: 0, y: 0 },
      { x: scaledWidth, y: 0 },
      { x: 0, y: scaledHeight },
      { x: scaledWidth, y: scaledHeight },
    ].map((corner) => ({
      x:
        exportPanX +
        corner.x * Math.cos(rotationRadians) -
        corner.y * Math.sin(rotationRadians),
      y:
        exportPanY +
        corner.x * Math.sin(rotationRadians) +
        corner.y * Math.cos(rotationRadians),
    }));

    const transformedPitchBottom = Math.max(
      ...transformedCorners.map((corner) => corner.y),
    );
    const croppedHeight = clamp(
      Math.ceil(transformedPitchBottom),
      1,
      canvasHeight,
    );

    if (croppedHeight === canvasHeight) {
      return renderCanvas.toDataURL("image/png");
    }

    const croppedCanvas = document.createElement("canvas");
    croppedCanvas.width = canvasWidth;
    croppedCanvas.height = croppedHeight;

    const croppedContext = croppedCanvas.getContext("2d");

    if (!croppedContext) {
      return renderCanvas.toDataURL("image/png");
    }

    croppedContext.drawImage(
      renderCanvas,
      0,
      0,
      canvasWidth,
      croppedHeight,
      0,
      0,
      canvasWidth,
      croppedHeight,
    );

    return croppedCanvas.toDataURL("image/png");
  }

  // Only explicit creation paths call this helper. Frame switches, edits,
  // playback, history restoration and loaded activities never propagate.
  function appendNewPitchElements(newObjects: PitchObject[], newLines: PitchLine[]) {
    if (!newObjects.length && !newLines.length) return;
    if (newObjects.length) setObjects(current => [...current, ...deepCopyObjects(newObjects)]);
    if (newLines.length) setLines(current => [...current, ...deepCopyLines(newLines)]);
    const activeIndex = frames.findIndex(frame => frame.id === activeFrameId);
    if (!addElementsToPreviousSlides || activeIndex <= 0) return;
    const previousIds = new Set(frames.slice(0, activeIndex).map(frame => frame.id));
    setFrames(current => current.map(frame => {
      if (!previousIds.has(frame.id)) return frame;
      const objectIds = new Set(frame.objects.map(object => object.id));
      const lineIds = new Set(frame.lines.map(line => line.id));
      return {
        ...frame,
        objects: [...frame.objects, ...deepCopyObjects(newObjects.filter(object => !objectIds.has(object.id)))],
        lines: [...frame.lines, ...deepCopyLines(newLines.filter(line => !lineIds.has(line.id)))],
      };
    }));
    const count = newObjects.length + newLines.length;
    setPropagationNotice({text: `${count === 1 ? "Element" : `${count} elements`} added to current slide and ${activeIndex} previous ${activeIndex === 1 ? "slide" : "slides"}.`});
  }

  function createHistorySnapshot(): HistorySnapshot {
    return {
      // Frame content is immutable; retain its references rather than cloning
      // all inactive slides for every local movement or property edit.
      otherFrames: frames.filter(frame => frame.id !== activeFrameId).map(({id, objects, lines}) => ({id, objects, lines})),
      objects: objects.map((object) => ({ ...object })),
      lines: lines.map((line) => ({
        ...line,
        points: line.points.map((point) => ({ ...point })),
      })),
    };
  }

  function restoreHistorySnapshot(snapshot: HistorySnapshot) {
    clearArea();
    setPropagationNotice(null);
    const previous = new Map(snapshot.otherFrames.map(frame => [frame.id, frame]));
    setFrames(current => current.map(frame => {
      const saved = previous.get(frame.id);
      return saved && frame.id !== activeFrameId
        ? { ...frame, objects: deepCopyObjects(saved.objects), lines: deepCopyLines(saved.lines) }
        : frame;
    }));
    setObjects(snapshot.objects.map((object) => ({ ...object })));
    setLines(
      snapshot.lines.map((line) => ({
        ...line,
        points: line.points.map((point) => ({ ...point })),
      })),
    );

    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setDraggingObjectId(null);
    setActiveLinePoints([]);
    setPanState(null);
  }

  function saveHistorySnapshot() {
    const snapshot = createHistorySnapshot();
    setUndoStack((currentStack) => [
      ...currentStack.slice(-49),
      snapshot,
    ]);

    setRedoStack([]);
  }

  function undoPitchChange() {
    if (undoStack.length === 0) {
      return;
    }

    const previousSnapshot = undoStack[undoStack.length - 1];
    const currentSnapshot = createHistorySnapshot();

    setUndoStack((currentStack) => currentStack.slice(0, -1));
    setRedoStack((currentStack) => [
      ...currentStack.slice(-49),
      currentSnapshot,
    ]);

    restoreHistorySnapshot(previousSnapshot);
    setMessage("Undone.");
  }

  function redoPitchChange() {
    if (redoStack.length === 0) {
      return;
    }

    const nextSnapshot = redoStack[redoStack.length - 1];
    const currentSnapshot = createHistorySnapshot();

    setRedoStack((currentStack) => currentStack.slice(0, -1));
    setUndoStack((currentStack) => [
      ...currentStack.slice(-49),
      currentSnapshot,
    ]);

    restoreHistorySnapshot(nextSnapshot);
    setMessage("Redone.");
  }

  function getPitchPointFromClient(clientX: number, clientY: number) {
    const rect = pitchRef.current?.getBoundingClientRect();

    if (!rect) {
      return { x: 0, y: 0 };
    }

    // The complete pitch layer transforms from its upper-left corner. Convert
    // the pointer into that layer's untransformed coordinate system.
    let localX = clientX - rect.left - pan.x;
    let localY = clientY - rect.top - pan.y;

    // Undo pitch rotation before undoing zoom.
    const rotationRadians = (-pitchRotationDegrees * Math.PI) / 180;
    const rotatedX =
      localX * Math.cos(rotationRadians) - localY * Math.sin(rotationRadians);
    const rotatedY =
      localX * Math.sin(rotationRadians) + localY * Math.cos(rotationRadians);

    localX = rotatedX / zoom;
    localY = rotatedY / zoom;

    return {
      x: clamp((localX / rect.width) * 100, 0, 100),
      y: clamp((localY / rect.height) * 100, 0, 100),
    };
  }

  function getPitchPoint(event: PointerEvent<HTMLDivElement>) {
    return getPitchPointFromClient(event.clientX, event.clientY);
  }

  function getPanBounds(forZoom: number) {
    const rect = pitchRef.current?.getBoundingClientRect();

    if (!rect) {
      return {
        minX: 0,
        maxX: 0,
        minY: 0,
        maxY: 0,
      };
    }

    if (forZoom < 1) {
      const centeredX = rect.width * (1 - forZoom) / 2;
      const fitted = isFitView || zoomAreaCanvasWidth !== null;
      const centeredY = rect.height * (1 - forZoom) / 2;
      return {
        minX: centeredX,
        maxX: centeredX,
        minY: fitted ? centeredY : -(rect.height * forZoom) / 2,
        maxY: fitted ? centeredY : 0,
      };
    }

    return {
      // Keep horizontal panning disabled at 1.00x. When zoomed in, preserve
      // the existing left/right boundaries so no white space is exposed.
      minX: forZoom <= 1 ? 0 : rect.width * (1 - forZoom),
      maxX: 0,

      // Retain upward panning at 1x, but allow the whole pitch to be reached
      // at higher zoom levels (including areas near the bottom touchline).
      minY: Math.min(-(rect.height * forZoom) / 2, rect.height * (1 - forZoom)),
      maxY: 0,
    };
  }

  function clampPanToZoom(nextPan: { x: number; y: number }, forZoom: number) {
    const bounds = getPanBounds(forZoom);

    return {
      x: clamp(nextPan.x, bounds.minX, bounds.maxX),
      y: clamp(nextPan.y, bounds.minY, bounds.maxY),
    };
  }

  function changeZoom(nextZoom: number) {
    if (isZoomLocked && !isPanMode) return;
    zoomRequestId.current++;
    const clampedZoom = clamp(nextZoom, 0.25, 8);
    // Keep the fitted canvas as the viewport when zooming from Fit.
    // Scale around its center without switching back to the full-size layout.
    if (isFitView || zoomAreaCanvasWidth !== null) {
      const bounds = pitchRef.current?.getBoundingClientRect();
      setZoom(clampedZoom);
      if (clampedZoom === 1) {
        setPan({ x: 0, y: 0 });
      } else if (bounds) {
        const ratio = clampedZoom / zoom;
        setPan((currentPan) => clampPanToZoom({
          x: bounds.width / 2 + (currentPan.x - bounds.width / 2) * ratio,
          y: bounds.height / 2 + (currentPan.y - bounds.height / 2) * ratio,
        }, clampedZoom));
      }
      return;
    }
    setZoom(clampedZoom);
    setPan((currentPan) => clampPanToZoom(
      clampedZoom < 1 ? { x: currentPan.x, y: currentPan.y * clampedZoom / zoom } : currentPan,
      clampedZoom,
    ));
  }

  function commitZoomPercent(value: string) {
    setZoomPercentDraft(null);
    if (isZoomLocked || !value.trim()) return;
    const percent = Number(value);
    if (Number.isFinite(percent)) {
      changeZoom(clamp(Math.round(percent), 25, 800) / 100);
    }
  }

  function fitPitchToScreen() {
    zoomRequestId.current++;
    setZoomPercentDraft(null);
    clearArea();
    setZoomAreaCanvasWidth(null);
    setIsFitView(true);
    setIsZoomAreaMode(false);
    setIsPanMode(false);
    setZoomAreaRect(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPanState(null);
    setMessage("Full pitch fitted. Use the zoom slider or percentage field to zoom from this view.");
  }

  function togglePanMode() {
    clearArea();
    setIsPanMode((previous) => !previous);
    setIsZoomAreaMode(false);
    setZoomAreaRect(null);
    setPanState(null);
    setMessage(isPanMode
      ? "Pan mode off. You can edit players and lines again."
      : "Pan mode on. Drag anywhere on the pitch to move the view without moving objects.");
  }

  function toggleZoomArea() {
    clearArea();
    setIsPanMode(false);
    setIsZoomAreaMode((previous) => !previous);
    setZoomAreaRect(null);
    setPanState(null);
    setActiveLinePoints([]);
    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setSelectedShapeIds([]);
    setSelectedLineId(null);
    setMessage("Drag a rectangle on the pitch to zoom into that area. Press Esc to cancel.");
  }

  useEffect(() => {
    if (!isZoomAreaMode) return;
    function cancelZoomArea(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsZoomAreaMode(false);
        setZoomAreaRect(null);
        setMessage("Zoom Area canceled.");
      }
    }
    window.addEventListener("keydown", cancelZoomArea);
    return () => window.removeEventListener("keydown", cancelZoomArea);
  }, [isZoomAreaMode]);

  function zoomAreaPoint(clientX: number, clientY: number) {
    const rect = pitchRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clamp(clientX - rect.left, 0, rect.width),
      y: clamp(clientY - rect.top, 0, rect.height),
    };
  }

  function resetView() {
    zoomRequestId.current++;
    setZoomPercentDraft(null);
    setIsPanMode(false);
    setZoomAreaCanvasWidth(null);
    setIsFitView(isPitchPoppedOut);
    setIsZoomAreaMode(false);
    setZoomAreaRect(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPanState(null);
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (isZoomLocked && !isPanMode) return;
    event.preventDefault();
    changeZoom(zoom + (event.deltaY < 0 ? 0.1 : -0.1));
  }

  function getObjectFillColor(type: ObjectToolType) {
    if (type === "team1") {
      return team1Color;
    }

    if (type === "team2") {
      return team2Color;
    }

    if (type === "cone") {
      return coneColor;
    }

    return undefined;
  }

  function getDefaultObjectSize(type: ObjectToolType) {
    if (type === "team1" || type === "team2") {
      return playerDefaultSize;
    }

    if (type === "cone") {
      return coneDefaultSize;
    }

    if (type === "ball") {
      return ballDefaultSize;
    }

    if (type === "mannequin") {
      return mannequinDefaultSize;
    }

    if (type === "miniGoal") {
      return 64;
    }

    if (type === "fullGoal") {
      return 112;
    }

    if (type === "textBox") {
      return 120;
    }

    return 36;
  }

  function getObjectPixelSize(object: PitchObject) {
    return (object.size ?? getDefaultObjectSize(object.type)) *
      iosObjectDisplayScale * pitchObjectScale;
  }

  function getObjectPixelHeight(object: PitchObject) {
    const width = getObjectPixelSize(object);

    if (object.type === "mannequin") {
      return width * 1.6;
    }

    if (object.type === "miniGoal") {
      return width * 0.625;
    }

    if (object.type === "fullGoal") {
      return width * 0.5;
    }

    if (object.type === "textBox") {
      return (Math.max(object.fontSize ?? 20, 20) + 16) * pitchObjectScale;
    }

    return width;
  }

  function addObject(type: ObjectToolType) {
    saveHistorySnapshot();

    const nextPlayerNumber = playerCount + 1;
    const similarObjects = objects.filter((object) => object.type === type);
    const pitchRect = pitchRef.current?.getBoundingClientRect();

    // Add new objects relative to the center of the pitch area that is
    // currently visible on screen. getPitchPointFromClient reverses the
    // current pan, rotation, and zoom so the stored x/y coordinates remain
    // anchored to the pitch.
    let visiblePlacementPoint = { x: 22, y: 50 };

    if (pitchRect) {
      // Determine the portion of the transformed pitch that is actually
      // visible inside the fixed viewport. Using the viewport center directly
      // is wrong after upward panning because the lower half of the viewport
      // may no longer contain any pitch.
      const transformedLeft = pitchRect.left + pan.x;
      const transformedTop = pitchRect.top + pan.y;
      const transformedRight =
        transformedLeft + pitchRect.width * zoom;
      const transformedBottom =
        transformedTop + pitchRect.height * zoom;

      const visibleLeft = Math.max(pitchRect.left, transformedLeft);
      const visibleTop = Math.max(pitchRect.top, transformedTop);
      const visibleRight = Math.min(pitchRect.right, transformedRight);
      const visibleBottom = Math.min(pitchRect.bottom, transformedBottom);

      const hasVisiblePitch =
        visibleRight > visibleLeft && visibleBottom > visibleTop;

      const placementClientX = hasVisiblePitch
        ? visibleLeft + (visibleRight - visibleLeft) * 0.22
        : pitchRect.left + pitchRect.width * 0.22;

      const placementClientY = hasVisiblePitch
        ? visibleTop + (visibleBottom - visibleTop) * 0.5
        : pitchRect.top + pitchRect.height * 0.5;

      visiblePlacementPoint = getPitchPointFromClient(
        placementClientX,
        placementClientY,
      );
    }

    // Start on the left-middle of the visible pitch. Offset repeated objects
    // slightly to the right and downward so they do not stack exactly.
    const objectIndex = similarObjects.length;
    const columnOffset = (objectIndex % 5) * 6;
    const rowOffset = Math.floor(objectIndex / 5) * 6;

    const nextX = clamp(visiblePlacementPoint.x + columnOffset, 5, 95);
    const rowY = clamp(visiblePlacementPoint.y + rowOffset, 5, 95);

    const newObject: PitchObject = {
      id: makeId(),
      type,
      x: nextX,
      y: rowY,
      label:
        type === "team1" || type === "team2" ? String(nextPlayerNumber) : "",
      playerName: "",
      rotation: 0,
      fillColor: getObjectFillColor(type),
      size: getDefaultObjectSize(type),
      playerShape:
        type === "team1"
          ? team1Shape
          : type === "team2"
            ? team2Shape
            : undefined,
      textColor:
        type === "team1" || type === "team2" ? playerTextColor : "#111827",
      textContent: type === "textBox" ? "Text" : undefined,
      fontSize: type === "textBox" ? 20 : undefined,
    };

    appendNewPitchElements([newObject], []);
  }

  function handleToolClick(tool: ToolType) {
    clearArea();
    const canToggleOff =
      tool === "textBox" ||
      tool === "line" ||
      tool === "freehand" ||
      tool === "dribble" ||
      tool === "eraser";

    if (canToggleOff && selectedTool === tool) {
      setSelectedTool(null);
      setSelectedObjectId(null);
      setSelectedObjectIds([]);
      setSelectedLineId(null);
      setActiveLinePoints([]);
      setLineDragState(null);
      setDraggingObjectId(null);
      setStraightGuideAngle(null);
      setMessage("");
      return;
    }

    setSelectedTool(tool);
    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setSelectedLineId(null);
    setActiveLinePoints([]);
    setLineDragState(null);
    setDraggingObjectId(null);
    setStraightGuideAngle(null);
    setMessage("");

    if (
      tool === "team1" ||
      tool === "team2" ||
      tool === "cone" ||
      tool === "ball" ||
      tool === "mannequin" ||
      tool === "miniGoal" ||
      tool === "fullGoal" ||
      tool === "textBox"
    ) {
      addObject(tool);
    }
  }

  function getLineEndpointSnap(
    proposedPoint: { x: number; y: number },
    excludeLineId?: string,
  ) {
    if (!isSnapToLines) {
      return null;
    }

    const pitchRect = pitchRef.current?.getBoundingClientRect();
    if (!pitchRect) {
      return null;
    }

    // Match the iOS feel: about a 38px capture radius on screen.
    // Pitch coordinates are percentages, so compare in rendered pixels.
    const proposedPixelX = (proposedPoint.x / 100) * pitchRect.width * zoom;
    const proposedPixelY = (proposedPoint.y / 100) * pitchRect.height * zoom;
    const snapRadius = 38;
    let closest: { point: { x: number; y: number }; distance: number } | null = null;

    for (const line of lines) {
      if (line.id === excludeLineId || line.points.length < 2) {
        continue;
      }

      const candidates = [line.points[0], line.points[line.points.length - 1]];

      for (const candidate of candidates) {
        const candidatePixelX = (candidate.x / 100) * pitchRect.width * zoom;
        const candidatePixelY = (candidate.y / 100) * pitchRect.height * zoom;
        const distance = Math.hypot(
          candidatePixelX - proposedPixelX,
          candidatePixelY - proposedPixelY,
        );

        if (
          distance <= snapRadius &&
          (!closest || distance < closest.distance)
        ) {
          closest = {
            point: { x: candidate.x, y: candidate.y },
            distance,
          };
        }
      }
    }

    return closest?.point ?? null;
  }

  function getLineHit(
    point: { x: number; y: number },
    shapesOnly = false,
  ): { line: PitchLine; mode: "whole" | "endpoint"; endpointIndex?: number } | null {
    const pitchRect = pitchRef.current?.getBoundingClientRect();
    if (!pitchRect) return null;

    const toPixels = (candidate: { x: number; y: number }) => ({
      x: (candidate.x / 100) * pitchRect.width * zoom,
      y: (candidate.y / 100) * pitchRect.height * zoom,
    });

    const pointer = toPixels(point);
    const endpointRadius = 14;
    const bodyRadius = 10;

    // Endpoints win over the line body, matching the iOS interaction.
    for (let lineIndex = lines.length - 1; lineIndex >= 0; lineIndex -= 1) {
      const line = lines[lineIndex];
      if (line.points.length < 2 || (shapesOnly && line.lineStyle !== "rectangle" && line.lineStyle !== "circle")) continue;

      const endpointIndexes = [0, line.points.length - 1];
      for (const endpointIndex of endpointIndexes) {
        const endpoint = toPixels(line.points[endpointIndex]);
        if (Math.hypot(endpoint.x - pointer.x, endpoint.y - pointer.y) <= endpointRadius) {
          return { line, mode: "endpoint", endpointIndex };
        }
      }
    }

    for (let lineIndex = lines.length - 1; lineIndex >= 0; lineIndex -= 1) {
      const line = lines[lineIndex];
      if (line.points.length < 2 || (shapesOnly && line.lineStyle !== "rectangle" && line.lineStyle !== "circle")) continue;

      if (line.lineStyle === "rectangle" || line.lineStyle === "circle") {
        const a=toPixels(line.points[0]), b=toPixels(line.points[line.points.length-1]);
        const x=Math.min(a.x,b.x), y=Math.min(a.y,b.y), w=Math.abs(a.x-b.x), h=Math.abs(a.y-b.y);
        let near=false;
        if(line.lineStyle === "rectangle") {
          near = pointer.x >= x-bodyRadius && pointer.x <= x+w+bodyRadius && pointer.y >= y-bodyRadius && pointer.y <= y+h+bodyRadius &&
            (Math.min(Math.abs(pointer.x-x),Math.abs(pointer.x-(x+w)),Math.abs(pointer.y-y),Math.abs(pointer.y-(y+h))) <= bodyRadius || Boolean(line.fillColor));
        } else {
          const rx=Math.max(w/2,1), ry=Math.max(h/2,1);
          const q=Math.sqrt(((pointer.x-x-w/2)/rx)**2+((pointer.y-y-h/2)/ry)**2);
          near=Math.abs(q-1)*Math.min(rx,ry) <= bodyRadius || (Boolean(line.fillColor) && q<=1);
        }
        if (near) return {line, mode:"whole"};
        continue;
      }
      const renderedPoints =
        line.lineStyle === "dribble" ? getDribblePolylinePoints(line.points) : line.points;

      for (let index = 0; index < renderedPoints.length - 1; index += 1) {
        const start = toPixels(renderedPoints[index]);
        const end = toPixels(renderedPoints[index + 1]);
        const distance = distanceFromPointToSegment({
          point: pointer,
          start,
          end,
        });

        if (distance <= bodyRadius) {
          return { line, mode: "whole" };
        }
      }
    }

    return null;
  }

  function clampWholeLineDelta(
    originalPoints: { x: number; y: number }[],
    deltaX: number,
    deltaY: number,
  ) {
    const minX = Math.min(...originalPoints.map((point) => point.x));
    const maxX = Math.max(...originalPoints.map((point) => point.x));
    const minY = Math.min(...originalPoints.map((point) => point.y));
    const maxY = Math.max(...originalPoints.map((point) => point.y));

    return {
      x: clamp(deltaX, -minX, 100 - maxX),
      y: clamp(deltaY, -minY, 100 - maxY),
    };
  }

  function getGuidedStraightEndpoint(
    start: { x: number; y: number },
    proposedEnd: { x: number; y: number },
  ) {
    if (!isStraightGuideEnabled) {
      return { point: proposedEnd, angle: null as number | null };
    }

    const pitchRect = pitchRef.current?.getBoundingClientRect();
    if (!pitchRect) {
      return { point: proposedEnd, angle: null as number | null };
    }

    // Work in rendered pixels so 45 degrees looks like 45 degrees on the
    // 3:4 pitch instead of using distorted percentage-space angles.
    const dx = ((proposedEnd.x - start.x) / 100) * pitchRect.width;
    const dy = ((proposedEnd.y - start.y) / 100) * pitchRect.height;
    const distance = Math.hypot(dx, dy);

    if (distance <= 4) {
      return { point: proposedEnd, angle: null as number | null };
    }

    const rawAngle = Math.atan2(dy, dx);
    const step = Math.PI / 4;
    const snappedAngle = Math.round(rawAngle / step) * step;
    const difference = Math.abs(
      Math.atan2(
        Math.sin(rawAngle - snappedAngle),
        Math.cos(rawAngle - snappedAngle),
      ),
    );
    const tolerance = (9 * Math.PI) / 180;

    if (difference > tolerance) {
      return { point: proposedEnd, angle: null as number | null };
    }

    const guidedPoint = {
      x:
        start.x +
        ((Math.cos(snappedAngle) * distance) / pitchRect.width) * 100,
      y:
        start.y +
        ((Math.sin(snappedAngle) * distance) / pitchRect.height) * 100,
    };
    const normalizedAngle =
      ((Math.round((snappedAngle * 180) / Math.PI) % 360) + 360) % 360;

    return {
      point: {
        x: clamp(guidedPoint.x, 0, 100),
        y: clamp(guidedPoint.y, 0, 100),
      },
      angle: normalizedAngle,
    };
  }

  function resolveStraightLinePoint(
    start: { x: number; y: number },
    rawPoint: { x: number; y: number },
  ) {
    // Snap To gets first priority when the pointer is already near an endpoint.
    const directSnap = getLineEndpointSnap(rawPoint);
    if (directSnap) {
      setStraightGuideAngle(null);
      return directSnap;
    }

    const guided = getGuidedStraightEndpoint(start, rawPoint);

    // When Guide moves the visible endpoint, check that guided endpoint too.
    // This lets Snap To and Guide work at the same time rather than competing.
    const guidedSnap = getLineEndpointSnap(guided.point);
    if (guidedSnap) {
      setStraightGuideAngle(null);
      return guidedSnap;
    }

    setStraightGuideAngle(guided.angle);
    return guided.point;
  }

  function handlePitchSelectionCapture(event: PointerEvent<HTMLDivElement>) {
    if (!event.shiftKey || event.button !== 0 || isPlayingAnimation) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-preview-exclude="true"]') && !target.closest('[data-pitch-line-id]') && !target.closest('[data-area-selection-overlay]')) return;
    const objectId = target?.closest('[data-pitch-object-id]')?.getAttribute('data-pitch-object-id');
    const lineId = target?.closest('[data-pitch-line-id]')?.getAttribute('data-pitch-line-id');
    const hit = lineId ? lines.find(line => line.id === lineId) : getLineHit(getPitchPoint(event))?.line;
    event.preventDefault();
    event.stopPropagation();
    setIsPanMode(false);
    setIsZoomAreaMode(false);
    setAreaMode(false);
    setAreaBox(null);
    areaGesture.current = null;
    setDraggingObjectId(null);
    setLineDragState(null);
    setActiveLinePoints([]);
    setShowShapeFillPicker(false);
    if (objectId) {
      if (selectedLineId && !selectedShapeIds.includes(selectedLineId)) setSelectedShapeIds(ids => [...ids, selectedLineId]);
      setSelectedObjectIds(ids => ids.includes(objectId) ? ids.filter(id => id !== objectId) : [...ids, objectId]);
    } else if (hit) {
      setSelectedShapeIds(ids => {
        const base = selectedLineId && !ids.includes(selectedLineId) ? [...ids, selectedLineId] : ids;
        return base.includes(hit.id) ? base.filter(id => id !== hit.id) : [...base, hit.id];
      });
    }
    setSelectedLineId(null);
    setSelectedObjectId(null);
  }

  function handlePitchPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.shiftKey) return;
    if (isPanMode && !isZoomAreaMode) {
      if (event.button !== 0) return;
      event.preventDefault();
      setPanState({
        startClientX: event.clientX, startClientY: event.clientY,
        startPanX: pan.x, startPanY: pan.y,
      });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (isZoomAreaMode) {
      if (event.button !== 0) return;
      event.preventDefault();
      const point = zoomAreaPoint(event.clientX, event.clientY);
      setZoomAreaRect({ startX: point.x, startY: point.y, endX: point.x, endY: point.y });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    let point = getPitchPoint(event);

    const targetLineId = event.target instanceof Element ? event.target.closest("[data-pitch-line-id]")?.getAttribute("data-pitch-line-id") : null;
    const groupHit = targetLineId ? { line: { id: targetLineId } } : getLineHit(point);
    if (event.button === 0 && groupHit && selectedShapeIds.includes(groupHit.line.id) && beginGroupDrag(event)) return;
    if (selectedObjectId || selectedObjectIds.length > 0 || selectedShapeIds.length > 0) {
      setSelectedObjectId(null);
      setSelectedObjectIds([]);
      setSelectedShapeIds([]);
    }

    // When zoom/pan is unlocked, dragging the empty pitch must always begin a
    // pan gesture, regardless of which drawing tool was selected previously.
    if (!isZoomLocked) {
      setPanState({
        startClientX: event.clientX,
        startClientY: event.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (selectedTool !== "eraser") {
      const geometricHit = getLineHit(point);
      const targetLine = targetLineId ? lines.find(l => l.id === targetLineId) : undefined;
      const lineHit = targetLine && geometricHit?.line.id !== targetLine.id ? {line:targetLine, mode:"whole" as const, endpointIndex:undefined} : geometricHit;

      if (lineHit) {
        saveHistorySnapshot();
        setSelectedLineId(lineHit.line.id);
        setSelectedShapeIds([lineHit.line.id]);
        setActiveLinePoints([]);
        setStraightGuideAngle(null);
        if (lineHit.line.isLocked) { setLineDragState(null); return; }
        setLineDragState({
          lineId: lineHit.line.id,
          mode: lineHit.mode,
          endpointIndex: lineHit.endpointIndex,
          startPoint: point,
          originalPoints: lineHit.line.points.map((linePoint) => ({ ...linePoint })),
        });
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }

      setSelectedLineId(null);
    }

    if (
      selectedTool === "line" ||
      selectedTool === "freehand" ||
      selectedTool === "dribble"
    ) {
      if (selectedTool === "line") {
        point = getLineEndpointSnap(point) ?? point;
        setStraightGuideAngle(null);
      }
      setActiveLinePoints([point]);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (selectedTool === "eraser") {
      eraseNearestLine(point);
    }
  }

  function handlePitchPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (isZoomAreaMode) {
      if (zoomAreaRect) {
        const point = zoomAreaPoint(event.clientX, event.clientY);
        setZoomAreaRect((current) => current ? { ...current, endX: point.x, endY: point.y } : null);
      }
      return;
    }
    const point = getPitchPoint(event);

    if (groupDrag.current) { moveGroupDrag(point); return; }

    if (draggingObjectId) {
      setObjects((currentObjects) =>
        currentObjects.map((object) =>
          object.id === draggingObjectId
            ? {
                ...object,
                x: point.x,
                y: point.y,
              }
            : object,
        ),
      );
      return;
    }

    if (panState) {
      setPan(
        clampPanToZoom(
          {
            x: panState.startPanX + (event.clientX - panState.startClientX),
            y: panState.startPanY + (event.clientY - panState.startClientY),
          },
          zoom,
        ),
      );
      return;
    }

    if (lineDragState) {
      const deltaX = point.x - lineDragState.startPoint.x;
      const deltaY = point.y - lineDragState.startPoint.y;

      setLines((currentLines) =>
        currentLines.map((line) => {
          if (line.id !== lineDragState.lineId || line.isLocked) return line;

          if (lineDragState.mode === "whole") {
            const clampedDelta = clampWholeLineDelta(
              lineDragState.originalPoints,
              deltaX,
              deltaY,
            );

            return {
              ...line,
              points: lineDragState.originalPoints.map((originalPoint) => ({
                x: originalPoint.x + clampedDelta.x,
                y: originalPoint.y + clampedDelta.y,
              })),
            };
          }

          const endpointIndex = lineDragState.endpointIndex;
          if (endpointIndex === undefined) return line;

          const movedPoint = {
            x: clamp(
              lineDragState.originalPoints[endpointIndex].x + deltaX,
              0,
              100,
            ),
            y: clamp(
              lineDragState.originalPoints[endpointIndex].y + deltaY,
              0,
              100,
            ),
          };

          const nextPoints = lineDragState.originalPoints.map((originalPoint) => ({
            ...originalPoint,
          }));
          nextPoints[endpointIndex] = movedPoint;

          return { ...line, points: nextPoints };
        }),
      );
      return;
    }

    if (
      (selectedTool === "freehand" || selectedTool === "dribble") &&
      activeLinePoints.length > 0
    ) {
      setActiveLinePoints((currentPoints) => [...currentPoints, point]);
      return;
    }

    if (selectedTool === "line" && activeLinePoints.length > 0) {
      const start = activeLinePoints[0];
      const resolvedPoint = resolveStraightLinePoint(start, point);
      setActiveLinePoints([start, resolvedPoint]);
      return;
    }

    // Eraser intentionally does nothing on pointer move.
    // A line is erased only when the eraser tool is active and the user
    // clicks/taps the line in handlePitchPointerDown.
  }

  function handlePitchPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (groupDrag.current) { groupDrag.current = null; return; }
    if (isZoomAreaMode) {
      if (zoomAreaRect) {
        const end = zoomAreaPoint(event.clientX, event.clientY);
        const selectionWidth = Math.abs(end.x - zoomAreaRect.startX);
        const selectionHeight = Math.abs(end.y - zoomAreaRect.startY);
        const rect = pitchRef.current?.getBoundingClientRect();
        if (rect && selectionWidth >= 12 && selectionHeight >= 12) {
          // Translate the drag endpoints into actual pitch-space positions.
          // Using the current canvas pixels directly stops working when Fit
          // switches between a narrow 3:4 canvas and the wider edit layout.
          const startPitch = getPitchPointFromClient(
            rect.left + zoomAreaRect.startX,
            rect.top + zoomAreaRect.startY,
          );
          const endPitch = getPitchPointFromClient(
            rect.left + end.x, rect.top + end.y,
          );
          const minX = Math.min(startPitch.x, endPitch.x) / 100;
          const maxX = Math.max(startPitch.x, endPitch.x) / 100;
          const minY = Math.min(startPitch.y, endPitch.y) / 100;
          const maxY = Math.max(startPitch.y, endPitch.y) / 100;
          const selectedFractionWidth = Math.max(0.001, maxX - minX);
          const selectedFractionHeight = Math.max(0.001, maxY - minY);

          // Make the full-size editor canvas the camera viewport, rather
          // than enlarging/shrinking the DOM pitch in response to the crop.
          // This leaves the complete background available when panning.
          const requestId = ++zoomRequestId.current;
          setIsFitView(isPitchPoppedOut);
          setZoomAreaCanvasWidth(null);
          setIsPanMode(false);
          setPanState(null);
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
              if (requestId !== zoomRequestId.current) return;
              const newRect = pitchRef.current?.getBoundingClientRect();
              if (!newRect) return;
              const visibleHeight = Math.max(180, Math.min(newRect.height,
                window.innerHeight - Math.max(0, newRect.top) - 20));
              const nextZoom = clamp(Math.min(
                0.94 / selectedFractionWidth,
                (0.94 * visibleHeight) / (selectedFractionHeight * newRect.height),
              ), 1, 8);
              const middleX = (minX + maxX) / 2 * newRect.width;
              const middleY = (minY + maxY) / 2 * newRect.height;
              const nextPan = {
                x: newRect.width / 2 - middleX * nextZoom,
                y: visibleHeight / 2 - middleY * nextZoom,
              };
              setZoom(nextZoom);
              setPan(clampPanToZoom(nextPan, nextZoom));
            });
          });
          setMessage("Selected area zoomed to fill the editing viewport. Use Pan to reposition or Fit to see the full pitch.");
        } else {
          setMessage("Drag a larger area to zoom in.");
        }
      }
      setZoomAreaRect(null);
      setIsZoomAreaMode(false);
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* already released */ }
      return;
    }
    if (lineDragState) {
      if (isSnapToLines && !lines.some(line => line.id === lineDragState.lineId && (line.lineStyle === "rectangle" || line.lineStyle === "circle"))) {
        setLines((currentLines) =>
          currentLines.map((line) => {
            if (line.id !== lineDragState.lineId || line.isLocked || line.points.length < 2) {
              return line;
            }

            if (lineDragState.mode === "endpoint") {
              const endpointIndex = lineDragState.endpointIndex;
              if (endpointIndex === undefined) return line;
              const snappedPoint = getLineEndpointSnap(
                line.points[endpointIndex],
                line.id,
              );
              if (!snappedPoint) return line;

              const nextPoints = line.points.map((point) => ({ ...point }));
              nextPoints[endpointIndex] = snappedPoint;
              return { ...line, points: nextPoints };
            }

            const first = line.points[0];
            const lastIndex = line.points.length - 1;
            const last = line.points[lastIndex];
            const snapFirst = getLineEndpointSnap(first, line.id);
            const snapLast = getLineEndpointSnap(last, line.id);

            const snapTarget = snapFirst ?? snapLast;
            const sourcePoint = snapFirst ? first : snapLast ? last : null;
            if (!snapTarget || !sourcePoint) return line;

            const delta = {
              x: snapTarget.x - sourcePoint.x,
              y: snapTarget.y - sourcePoint.y,
            };
            const clampedDelta = clampWholeLineDelta(line.points, delta.x, delta.y);

            return {
              ...line,
              points: line.points.map((point) => ({
                x: point.x + clampedDelta.x,
                y: point.y + clampedDelta.y,
              })),
            };
          }),
        );
      }

      setLineDragState(null);
      setStraightGuideAngle(null);

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer may not have been captured.
      }
      return;
    }

    if (draggingObjectId) {
      setDraggingObjectId(null);
      return;
    }

    if (panState) {
      setPanState(null);

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer may not have been captured.
      }

      return;
    }

    if (
      (selectedTool === "line" ||
        selectedTool === "freehand" ||
        selectedTool === "dribble") &&
      activeLinePoints.length > 1
    ) {
      saveHistorySnapshot();

      const newLine: PitchLine = {
        id: makeId(),
        points: activeLinePoints,
        dashed: selectedTool === "dribble" ? false : isDashed,
        arrow: selectedTool === "dribble" ? true : isArrow,
        color: lineColor,
        lineWidth,
        lineStyle: selectedTool === "dribble" ? "dribble" : "standard",
      };
      appendNewPitchElements([], [newLine]);
    }

    setActiveLinePoints([]);
    setStraightGuideAngle(null);

    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer may not have been captured.
    }
  }

  function eraseNearestLine(point: { x: number; y: number }) {
    const eraseTolerance = 3.2;

    const lineToErase = lines.find((line) => {
      if (line.points.length < 2) {
        return false;
      }

      for (let index = 0; index < line.points.length - 1; index += 1) {
        const start = line.points[index];
        const end = line.points[index + 1];

        const distance = distanceFromPointToSegment({
          point,
          start,
          end,
        });

        if (distance <= eraseTolerance) {
          return true;
        }
      }

      return false;
    });

    if (!lineToErase) {
      return;
    }

    saveHistorySnapshot();

    setLines((currentLines) =>
      currentLines.filter((line) => line.id !== lineToErase.id),
    );
  }

  function deleteObject(objectId: string) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.filter((object) => object.id !== objectId),
    );

    setSelectedObjectIds((currentIds) =>
      currentIds.filter((id) => id !== objectId),
    );

    if (selectedObjectId === objectId) {
      setSelectedObjectId(null);
    }

    setMessage("Object deleted.");
  }

  function rotateObject(objectId: string) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              rotation: (object.rotation + 45) % 360,
            }
          : object,
      ),
    );
  }

  function openObjectEditor(objectId: string) {
    setSelectedShapeIds([]); setSelectedLineId(null);
    setSelectedObjectIds([objectId]);
    setSelectedObjectId(objectId);
    setMessage("");
  }

  function openObjectEditorFromContextMenu(
    event: ReactMouseEvent<HTMLElement>,
    objectId: string,
  ) {
    event.preventDefault();
    event.stopPropagation();
    openObjectEditor(objectId);
  }

  function updateObjectSize(objectId: string, size: number) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              size,
            }
          : object,
      ),
    );
  }

  function updateObjectColor(objectId: string, fillColor: string) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              fillColor,
            }
          : object,
      ),
    );
  }

  function updatePlayerShape(objectId: string, playerShape: PlayerShape) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              playerShape,
            }
          : object,
      ),
    );
  }

  function updatePlayerDisplayMode(
    objectId: string,
    playerDisplayModeOverride: PlayerDisplayMode,
  ) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              playerDisplayModeOverride,
            }
          : object,
      ),
    );
  }

  function updatePlayerNumber(objectId: string, label: string) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              label,
            }
          : object,
      ),
    );
  }

  function updatePlayerName(objectId: string, playerName: string) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              playerName,
            }
          : object,
      ),
    );
  }

  function updateObjectTextColor(objectId: string, textColor: string) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              textColor,
            }
          : object,
      ),
    );
  }

  function updateTextContent(objectId: string, textContent: string) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              textContent,
            }
          : object,
      ),
    );
  }

  function updateTextFontSize(objectId: string, fontSize: number) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.id === objectId
          ? {
              ...object,
              fontSize,
            }
          : object,
      ),
    );
  }

  function applyShapeToExistingPlayers(
    objectType: "team1" | "team2",
    playerShape: PlayerShape,
    messageText: string,
  ) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.type === objectType
          ? {
              ...object,
              playerShape,
            }
          : object,
      ),
    );

    setMessage(messageText);
  }

  function applyColorToExistingObjects(
    objectTypes: ObjectToolType[],
    fillColor: string,
    messageText: string,
  ) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        objectTypes.includes(object.type)
          ? {
              ...object,
              fillColor,
            }
          : object,
      ),
    );

    setMessage(messageText);
  }

  function applyTextColorToExistingPlayers(
    textColor: string,
    messageText: string,
  ) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        object.type === "team1" || object.type === "team2"
          ? {
              ...object,
              textColor,
            }
          : object,
      ),
    );

    setMessage(messageText);
  }

  function applySizeToExistingObjects(
    objectTypes: ObjectToolType[],
    size: number,
    messageText: string,
  ) {
    saveHistorySnapshot();

    setObjects((currentObjects) =>
      currentObjects.map((object) =>
        objectTypes.includes(object.type)
          ? {
              ...object,
              size,
            }
          : object,
      ),
    );

    setMessage(messageText);
  }

  function clearPitch() {
    saveHistorySnapshot();

    setObjects([]);
    setLines([]);
    setActiveLinePoints([]);
    setSelectedLineId(null);
    setLineDragState(null);
    setDraggingObjectId(null);
    setSelectedObjectId(null);
    setSelectedObjectIds([]);
    setPanState(null);
    setMessage("Pitch cleared.");
  }

  function duplicateObject(objectId: string) {
    const sourceObject = objects.find((object) => object.id === objectId);

    if (!sourceObject) {
      return;
    }

    saveHistorySnapshot();

    const pitchRect = pitchRef.current?.getBoundingClientRect();
    const objectWidth = getObjectPixelSize(sourceObject);
    const horizontalGap = 16;

    // Put the copy just to the right of the original, similar to the iOS
    // Activity Planner. Convert the object's pixel width into pitch-percent
    // coordinates so the spacing stays sensible across different screen sizes.
    const offsetPercent = pitchRect
      ? ((objectWidth + horizontalGap) / Math.max(pitchRect.width, 1)) * 100
      : 7;

    // Each press of + should create another visible copy instead of stacking
    // every duplicate in exactly the same spot. Walk outward from the original
    // until we find an open position.
    const existingObjects = objects.filter(
      (candidate) => candidate.id !== sourceObject.id,
    );

    function positionIsOccupied(candidateX: number, candidateY: number) {
      const horizontalTolerance = Math.max(offsetPercent * 0.45, 2.5);
      const verticalTolerance = 3;

      return existingObjects.some(
        (candidate) =>
          Math.abs(candidate.x - candidateX) <= horizontalTolerance &&
          Math.abs(candidate.y - candidateY) <= verticalTolerance,
      );
    }

    let duplicateX = sourceObject.x;
    let duplicateY = sourceObject.y;
    let foundOpenPosition = false;

    // Prefer creating copies to the right, just like iOS.
    for (let step = 1; step <= 8; step += 1) {
      const candidateX = sourceObject.x + offsetPercent * step;

      if (candidateX <= 96 && !positionIsOccupied(candidateX, sourceObject.y)) {
        duplicateX = candidateX;
        foundOpenPosition = true;
        break;
      }
    }

    // If the right side is full, work back to the left.
    if (!foundOpenPosition) {
      for (let step = 1; step <= 8; step += 1) {
        const candidateX = sourceObject.x - offsetPercent * step;

        if (candidateX >= 4 && !positionIsOccupied(candidateX, sourceObject.y)) {
          duplicateX = candidateX;
          foundOpenPosition = true;
          break;
        }
      }
    }

    // Final fallback: stagger slightly downward rather than stacking exactly.
    if (!foundOpenPosition) {
      duplicateX = clamp(sourceObject.x + offsetPercent, 4, 96);
      duplicateY = clamp(sourceObject.y + 5, 4, 96);
    }

    const duplicate: PitchObject = {
      ...sourceObject,
      id: makeId(),
      x: clamp(duplicateX, 4, 96),
      y: clamp(duplicateY, 4, 96),
    };

    appendNewPitchElements([duplicate], []);

    // Keep the original selected so the + button stays on the same object,
    // matching the iOS behavior.
    setSelectedObjectIds([sourceObject.id]);
    setSelectedObjectId(null);
    setDraggingObjectId(null);
    setMessage(`${getObjectDisplayName(sourceObject.type)} duplicated.`);
  }

  function renderSelectedObjectDuplicateControl() {
    if (isPlayingAnimation || selectedObjectIds.length !== 1 || selectedShapeIds.length > 0) {
      return null;
    }

    const selectedId = selectedObjectIds[0];
    const object = objects.find((candidate) => candidate.id === selectedId);

    if (!object) {
      return null;
    }

    const width = getObjectPixelSize(object);
    const height = getObjectPixelHeight(object);
    const inverseZoom = 1 / Math.max(zoom, 0.01);

    return (
      <button
        type="button"
        data-preview-exclude="true"
        aria-label={`Duplicate ${getObjectDisplayName(object.type)}`}
        title="Duplicate"
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          duplicateObject(object.id);
        }}
        className="absolute z-50 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0d2140] text-xl font-black leading-none text-white shadow-lg hover:bg-sky-700"
        style={{
          left: `calc(${object.x}% - ${width / 2 + 10}px)`,
          top: `calc(${object.y}% - ${height / 2 + 10}px)`,
          transform: `translate(-50%, -50%) scale(${inverseZoom})`,
          transformOrigin: "center center",
        }}
      >
        +
      </button>
    );
  }

  // Mixed selection supports pitch objects and all drawn lines/shapes.
  function deleteSelectedObjects() {
    const objectIds = new Set(selectedObjectIds);
    const shapeIds = new Set(selectedShapeIds);
    const count = objects.filter((object) => objectIds.has(object.id)).length +
      lines.filter((line) => shapeIds.has(line.id)).length;
    if (!count) return;
    saveHistorySnapshot();
    setObjects((current) => current.filter((object) => !objectIds.has(object.id)));
    setLines((current) => current.filter((line) => !shapeIds.has(line.id)));
    setSelectedObjectIds([]);
    setSelectedShapeIds([]);
    setSelectedObjectId(null);
    setSelectedLineId(null);
    setDraggingObjectId(null);
    if (areaMode) setAreaBox(null);
    setMessage(`${count} items deleted.`);
  }

  function duplicateSelectedItems() {
    const sourceObjects = objects.filter(o => selectedObjectIds.includes(o.id));
    const sourceLines = lines.filter(l => selectedShapeIds.includes(l.id));
    if (sourceObjects.length + sourceLines.length < (areaMode ? 1 : 2) || isPlayingAnimation) return;
    const points = [...sourceObjects, ...sourceLines.flatMap(l => l.points)];
    if (!points.length) return;
    const minX = Math.min(...points.map(p => p.x));
    const maxX = Math.max(...points.map(p => p.x));
    const minY = Math.min(...points.map(p => p.y));
    const maxY = Math.max(...points.map(p => p.y));
    // Use one shared offset to preserve the arrangement of the entire group.
    const offset = (min: number, max: number) => {
      const forward = Math.max(0, 100 - max);
      const backward = Math.max(0, min);
      return forward >= 3 || forward >= backward
        ? Math.min(3, forward) : -Math.min(3, backward);
    };
    const dx = offset(minX, maxX), dy = offset(minY, maxY);
    const shift = (p: AreaPoint) => ({ x: p.x + dx, y: p.y + dy });
    if (areaMode && areaBox) {
      const b = areaBounds(areaBox);
      // The shared offset must also keep the selection rectangle on the pitch.
      const areaDx = clamp(dx, -b.left, 100 - b.right);
      const areaDy = clamp(dy, -b.top, 100 - b.bottom);
      duplicateArea(areaDx, areaDy);
      return;
    }
    const objectCopies = sourceObjects.map(o => ({ ...o, ...shift(o), id: makeId() }));
    const lineCopies = sourceLines.map(l => ({ ...l, id: makeId(), points: l.points.map(shift) }));
    saveHistorySnapshot();
    appendNewPitchElements(objectCopies, lineCopies);
    setSelectedObjectIds(objectCopies.map(o => o.id));
    setSelectedShapeIds(lineCopies.map(l => l.id));
    setSelectedObjectId(null);
    setSelectedLineId(null);
    setDraggingObjectId(null);
    setLineDragState(null);
    groupDrag.current = null;
    groupScaleBase.current = null;
    groupScaleGesture.current = false;
    setGroupScale(100);
    setMessage(`${objectCopies.length + lineCopies.length} items duplicated.`);
  }

  function beginGroupDrag(event: PointerEvent<HTMLElement>) {
    if (selectedObjectIds.length + selectedShapeIds.length < 2 || isPlayingAnimation) return false;
    event.preventDefault();
    setSelectedLineId(null); setSelectedObjectId(null); setLineDragState(null); setDraggingObjectId(null); setActiveLinePoints([]);
    groupDrag.current = {
      start: getPitchPointFromClient(event.clientX, event.clientY),
      objects: objects.filter(o => selectedObjectIds.includes(o.id)),
      lines: lines.filter(l => selectedShapeIds.includes(l.id) && !l.isLocked), changed: false,
    };
    pitchRef.current?.setPointerCapture(event.pointerId);
    return true;
  }

  function moveGroupDrag(point: AreaPoint) {
    const g = groupDrag.current;
    if (!g) return;
    const points = [...g.objects, ...g.lines.flatMap(l => l.points)];
    if (!points.length) return;
    const dx = clamp(point.x - g.start.x, -Math.min(...points.map(p => p.x)), 100 - Math.max(...points.map(p => p.x)));
    const dy = clamp(point.y - g.start.y, -Math.min(...points.map(p => p.y)), 100 - Math.max(...points.map(p => p.y)));
    if (!g.changed && Math.abs(dx) + Math.abs(dy) < .15) return;
    if (!g.changed) { saveHistorySnapshot(); g.changed = true; groupScaleBase.current = null; setGroupScale(100); }
    setObjects(prev => prev.map(o => { const old = g.objects.find(v => v.id === o.id); return old ? {...o, x: old.x + dx, y: old.y + dy} : o; }));
    setLines(prev => prev.map(l => { const old = g.lines.find(v => v.id === l.id); return old && !l.isLocked ? {...l, points: old.points.map(p => ({x:p.x+dx,y:p.y+dy}))} : l; }));
  }

  function resizeSelectedObjects(value: number) {
    if (!groupScaleBase.current) groupScaleBase.current = {
      objects: objects.filter(o => selectedObjectIds.includes(o.id)),
      lines: lines.filter(l => selectedShapeIds.includes(l.id)),
    };
    if (!groupScaleGesture.current) saveHistorySnapshot();
    const base = groupScaleBase.current;
    const factor = value / 100;
    setGroupScale(value);
    const resizeObject = (o: PitchObject): PitchObject => {
      const old = base.objects.find(v => v.id === o.id);
      if (!old) return o;
      const range = getSizeRange(o.type);
      return {...o, size: clamp((old.size ?? getDefaultObjectSize(o.type)) * factor, range.min, range.max),
        ...(o.type === "textBox" ? {fontSize: clamp((old.fontSize ?? 20) * factor, 8, 100)} : {})};
    };
    const resizeLine = (l: PitchLine): PitchLine => {
      const old = base.lines.find(v => v.id === l.id);
      if (!old || l.isLocked || !old.points.length) return l;
      const xs = old.points.map(p => p.x), ys = old.points.map(p => p.y);
      const cx = (Math.min(...xs)+Math.max(...xs))/2, cy = (Math.min(...ys)+Math.max(...ys))/2;
      const hx = (Math.max(...xs)-Math.min(...xs))/2, hy = (Math.max(...ys)-Math.min(...ys))/2;
      const scale = Math.min(factor, hx ? Math.min(cx,100-cx)/hx : Infinity, hy ? Math.min(cy,100-cy)/hy : Infinity);
      return {...l, points: old.points.map(p => ({x:cx+(p.x-cx)*scale,y:cy+(p.y-cy)*scale}))};
    };
    setObjects(prev => prev.map(resizeObject));
    setLines(prev => prev.map(resizeLine));
    if (areaMode) {
      const rect = pitchRef.current?.getBoundingClientRect();
      const width = Math.max(1, rect?.width ?? 1000);
      const height = Math.max(1, rect?.height ?? 1000);
      const corners = base.objects.map(resizeObject).flatMap(o => {
        const hx = getObjectPixelSize(o) * zoom / width * 50;
        const hy = getObjectPixelHeight(o) * zoom / height * 50;
        return [{x:o.x-hx,y:o.y-hy},{x:o.x+hx,y:o.y+hy}];
      }).concat(base.lines.map(resizeLine).flatMap(l => l.points));
      if (corners.length) setAreaBox({
        a:{x:clamp(Math.min(...corners.map(p=>p.x))-1,0,100),y:clamp(Math.min(...corners.map(p=>p.y))-1,0,100)},
        b:{x:clamp(Math.max(...corners.map(p=>p.x))+1,0,100),y:clamp(Math.max(...corners.map(p=>p.y))+1,0,100)},
      });
    }
  }

  function renderMultiSelectionControls() {
    const objectIds = new Set(selectedObjectIds);
    const shapeIds = new Set(selectedShapeIds);
    const selected = objects.filter((object) => objectIds.has(object.id))
      .map((object) => ({ x: object.x, y: object.y }));
    const selectedPlayers = objects.filter(o => objectIds.has(o.id) && (o.type === "team1" || o.type === "team2"));
    const applyPlayerColor = (fillColor: string) => { saveHistorySnapshot(); setObjects(prev => prev.map(o => objectIds.has(o.id) && (o.type === "team1" || o.type === "team2") ? {...o, fillColor} : o)); };
    const selectedShapes = lines.filter((line) => shapeIds.has(line.id) && line.points.length >= 2);
    selectedShapes.forEach((shape) => selected.push({
      x: (Math.min(...shape.points.map(p => p.x)) + Math.max(...shape.points.map(p => p.x))) / 2,
      y: (Math.min(...shape.points.map(p => p.y)) + Math.max(...shape.points.map(p => p.y))) / 2,
    }));
    if (isPlayingAnimation || selected.length < (areaMode ? 1 : 2)) return null;
    const centerX = selected.reduce((sum, item) => sum + item.x, 0) / selected.length;
    const topY = areaMode && areaBox ? areaBounds(areaBox).top : Math.min(...selected.map((item) => item.y));
    const inverseZoom = 1 / Math.max(zoom, 0.01);
    return (
      <div data-preview-exclude="true"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        className={`absolute ${areaMode ? "z-[78]" : "z-50"} flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-xl`}
        style={{
          left: `${clamp(centerX, 25, 75)}%`,
          top: `${clamp(topY, 12, 90)}%`,
          transform: `translate(-50%, -125%) scale(${inverseZoom})`,
          transformOrigin: "center bottom",
        }}
      >
        <span>{selected.length} selected</span>
        <label className="flex items-center gap-1">Size
          <input type="range" min={25} max={200} step={5} value={groupScale}
            aria-label="Resize all selected items" className="w-24 accent-sky-700"
            onPointerDown={event => { event.stopPropagation(); saveHistorySnapshot(); groupScaleGesture.current = true; }}
            onPointerUp={() => { groupScaleGesture.current = false; }}
            onPointerCancel={() => { groupScaleGesture.current = false; }}
            onChange={event => resizeSelectedObjects(Number(event.target.value))} />
          <span className="w-9 text-right tabular-nums">{groupScale}%</span>
        </label>
        {selectedPlayers.length > 0 && <div className="relative">
          <button type="button" title="Change selected player colors" aria-label="Change selected player colors" aria-expanded={showGroupPlayerColors} onClick={()=>setShowGroupPlayerColors(v=>!v)} className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-sky-700">◉</button>
          {showGroupPlayerColors && <div className="absolute right-0 top-full z-[80] mt-2 w-48 rounded-lg border bg-white p-2 shadow-xl">
            <div className="mb-2 text-xs">Selected player color</div>
            <div className="flex flex-wrap gap-2">{presetColors.map(c=><button key={c.value} type="button" title={c.label} aria-label={c.label} className="h-7 w-7 rounded-full border border-slate-400" style={{backgroundColor:c.value}} onClick={()=>applyPlayerColor(c.value)}/>)}</div>
            <input type="color" aria-label="Custom selected player color" className="mt-2 h-8 w-full" value={selectedPlayers[0].fillColor || (selectedPlayers[0].type === "team1" ? team1Color : team2Color)} onChange={e=>applyPlayerColor(e.target.value)}/>
          </div>}
        </div>}
        <button type="button" onClick={duplicateSelectedItems}
          aria-label="Duplicate all selected items" title="Duplicate all selected items"
          className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-lg font-bold text-sky-700 hover:bg-sky-100">
          +
        </button>
        <button type="button" onClick={deleteSelectedObjects}
          aria-label="Delete all selected items" title="Delete all selected items"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700">
          <SmallTrashIcon />
        </button>
      </div>
    );
  }

  function startDraggingObject(
    event: PointerEvent<HTMLButtonElement>,
    objectId: string,
  ) {
    event.stopPropagation();

    if (event.button !== 0 || isPlayingAnimation) return;
    if (event.shiftKey) {
      if (selectedLineId && !selectedShapeIds.includes(selectedLineId)) setSelectedShapeIds(prev => [...prev, selectedLineId]);
      setSelectedLineId(null);
      selectObject(objectId, true);
      setDraggingObjectId(null);
      return;
    }

    if (selectedObjectIds.includes(objectId) && beginGroupDrag(event)) return;
    setSelectedLineId(null);
    setSelectedShapeIds([]);

    // A normal click highlights the object for moving/deleting, but does not
    // open its properties. Properties open only by double-click or right-click.
    setSelectedObjectIds([objectId]);
    setSelectedObjectId(null);

    saveHistorySnapshot();
    setDraggingObjectId(objectId);
  }

  function addShape(style: "rectangle" | "circle") {
    clearArea();
    saveHistorySnapshot();
    const rect = pitchRef.current?.getBoundingClientRect();
    const center = rect ? getPitchPointFromClient(rect.left + rect.width * 0.5, rect.top + rect.height * 0.46) : {x:50,y:46};
    const width = 32, height = style === "circle" ? 24 : 20;
    const shape: PitchLine = { id: makeId(), points: [
      {x:clamp(center.x-width/2,0,100),y:clamp(center.y-height/2,0,100)},
      {x:clamp(center.x+width/2,0,100),y:clamp(center.y+height/2,0,100)}],
      dashed:isDashed, arrow:false, color:lineColor, lineWidth, lineStyle:style, fillColor:null };
    appendNewPitchElements([], [shape]);
    setSelectedLineId(shape.id);
    setSelectedShapeIds([shape.id]);
    setShowShapeFillPicker(false);
    setSelectedTool("line");
  }

  function clearArea() {
    setAreaMode(false); setAreaBox(null); areaGesture.current=null; groupDrag.current=null; groupScaleBase.current=null; setGroupScale(100); groupScaleGesture.current=false;
    setSelectedObjectIds([]); setSelectedShapeIds([]); setSelectedLineId(null);
  }
  function areaBounds(box:AreaBox) {return {left:Math.min(box.a.x,box.b.x),right:Math.max(box.a.x,box.b.x),top:Math.min(box.a.y,box.b.y),bottom:Math.max(box.a.y,box.b.y)};}
  function areaDown(e:PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    if(e.button!==0 || isPlayingAnimation)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
    const start=getPitchPointFromClient(e.clientX,e.clientY);
    const bounds=areaBox&&areaBounds(areaBox);
    const moving=!!bounds && (selectedObjectIds.length+selectedShapeIds.length>0) && start.x>=bounds.left && start.x<=bounds.right && start.y>=bounds.top && start.y<=bounds.bottom;
    const box=moving&&areaBox?areaBox:{a:start,b:start};
    areaGesture.current={start,box,moving,objects:objects.filter(o=>selectedObjectIds.includes(o.id)),lines:lines.filter(l=>selectedShapeIds.includes(l.id)),changed:false};
    if(!moving){setSelectedObjectIds([]);setSelectedShapeIds([]);setAreaBox(box);}
  }
  function areaMove(e:PointerEvent<HTMLDivElement>) {
    const g=areaGesture.current;if(!g)return;e.stopPropagation();
    const point=getPitchPointFromClient(e.clientX,e.clientY);
    if(!g.moving){setAreaBox({a:g.start,b:point});return;}
    const bounds=areaBounds(g.box);
    const dx=clamp(point.x-g.start.x,-bounds.left,100-bounds.right),dy=clamp(point.y-g.start.y,-bounds.top,100-bounds.bottom);
    if(!g.changed && (Math.abs(dx)+Math.abs(dy)<.2))return;
    if(!g.changed){saveHistorySnapshot();g.changed=true;groupScaleBase.current=null;groupScaleGesture.current=false;setGroupScale(100);}
    const shift=(p:AreaPoint)=>({x:p.x+dx,y:p.y+dy});
    setObjects(prev=>prev.map(o=>{const old=g.objects.find(v=>v.id===o.id);return old?{...o,...shift(old)}:o;}));
    setLines(prev=>prev.map(l=>{const old=g.lines.find(v=>v.id===l.id);return old && !l.isLocked?{...l,points:old.points.map(shift)}:l;}));
    setAreaBox({a:shift(g.box.a),b:shift(g.box.b)});
  }
  function areaUp(e:PointerEvent<HTMLDivElement>) {
    const g=areaGesture.current;if(!g)return;e.stopPropagation();areaGesture.current=null;
    if(g.moving)return;
    const end=getPitchPointFromClient(e.clientX,e.clientY), box={a:g.start,b:end}, b=areaBounds(box);
    if(b.right-b.left<.5 || b.bottom-b.top<.5){setAreaBox(null);return;}
    const inside=(p:AreaPoint)=>p.x>=b.left&&p.x<=b.right&&p.y>=b.top&&p.y<=b.bottom;
    const rect=pitchRef.current?.getBoundingClientRect();
    const ids=objects.filter(o=>{const hx=getObjectPixelSize(o)/2/Math.max(1,rect?.width??1000)*100,hy=getObjectPixelHeight(o)/2/Math.max(1,rect?.height??1000)*100;return inside({x:o.x-hx,y:o.y-hy})&&inside({x:o.x+hx,y:o.y+hy});}).map(o=>o.id);
    const lids=lines.filter(l=>l.points.length>0&&l.points.every(inside)).map(l=>l.id);
    setSelectedObjectIds(ids);setSelectedShapeIds(lids);setAreaBox(ids.length+lids.length?box:null);
  }
  function duplicateArea(dx: number, dy: number) {
    if(!areaBox)return;
    const shift=(p:AreaPoint)=>({x:p.x+dx,y:p.y+dy});
    const copies=objects.filter(o=>selectedObjectIds.includes(o.id)).map(o=>({...o,...shift(o),id:makeId()}));
    const lineCopies=lines.filter(l=>selectedShapeIds.includes(l.id)).map(l=>({...l,id:makeId(),points:l.points.map(shift)}));
    if(!copies.length&&!lineCopies.length)return;saveHistorySnapshot();
    appendNewPitchElements(copies, lineCopies);setSelectedObjectIds(copies.map(o=>o.id));setSelectedShapeIds(lineCopies.map(l=>l.id));setAreaBox({a:shift(areaBox.a),b:shift(areaBox.b)});
    setSelectedObjectId(null);setSelectedLineId(null);setDraggingObjectId(null);setLineDragState(null);
    groupScaleBase.current=null;groupScaleGesture.current=false;setGroupScale(100);
    setMessage(`${copies.length + lineCopies.length} items duplicated.`);
  }
  function chooseShape(style: ShapeStyle) {
    setSelectedShapeStyle(style);setShowShapeMenu(false);
    if(style === "rectangle" || style === "circle") addShape(style); else handleToolClick(style);
  }
  function renderExtraTools(){return <>
    <button type="button" title="Select area" aria-pressed={areaMode} onClick={()=>{if(areaMode){clearArea();return;}setSelectedTool(null);setActiveLinePoints([]);setLineDragState(null);setDraggingObjectId(null);setSelectedObjectId(null);setSelectedLineId(null);setSelectedObjectIds([]);setSelectedShapeIds([]);setIsPanMode(false);setIsZoomAreaMode(false);setAreaMode(true);}} className={`flex h-12 w-12 flex-col items-center justify-center rounded-lg border text-[10px] font-semibold md:h-14 md:w-14 ${areaMode?'bg-[#0d2140] text-white':'bg-white text-slate-700'}`}><svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="5" width="22" height="22" strokeDasharray="4 3"/></svg>Select</button>
    <button type="button" title="Import or trace image (or paste screenshot)" onClick={()=>{clearArea();if(traceReference){setTraceControlsOpen(v=>!v);setTraceCollapsed(false);}else traceUploadRef.current?.click();}} className={`flex h-12 w-12 flex-col items-center justify-center rounded-lg border text-[10px] font-semibold md:h-14 md:w-14 ${traceReference?'bg-sky-100 text-sky-800':'bg-white text-slate-700'}`}><svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="5" width="24" height="22" rx="2"/><circle cx="11" cy="12" r="2"/><path d="M5 24L15 15L21 21L25 17L28 21"/></svg>Trace</button>
  </>;}
  function renderToolButton(tool: {type: ToolType;label:string;shortLabel:string}) {
    if(tool.type === "freehand" || tool.type === "dribble")return null;
    if(tool.type === "line") {
      const active = selectedTool === "line" || selectedTool === "freehand" || selectedTool === "dribble";
      const labels:Record<ShapeStyle,string>={line:"Line",rectangle:"Rectangle",circle:"Circle",freehand:"Free Line",dribble:"Dribble Line"};
      return <div key="shape" data-draw-menu className="relative flex h-12 md:h-14">
        <button type="button" title={labels[selectedShapeStyle]} aria-pressed={active} onClick={()=>chooseShape(selectedShapeStyle)} className={`flex w-11 flex-col items-center justify-center rounded-l-lg border text-[10px] font-semibold ${active?'border-[#0d2140] bg-[#0d2140] text-white':'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
          <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.5">{selectedShapeStyle==='rectangle'?<rect x="5" y="7" width="22" height="18"/>:selectedShapeStyle==='circle'?<circle cx="16" cy="16" r="11"/>:selectedShapeStyle==='freehand'?<path d="M4 24Q10 2 16 18T28 7"/>:selectedShapeStyle==='dribble'?<path d="M6 26L14 19L9 13L18 7L26 12"/>:<path d="M6 26L26 6"/>}</svg>Draw
        </button>
        <button type="button" aria-label="Choose drawing tool" aria-expanded={showShapeMenu} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setDrawMenuPosition({left:Math.max(8,Math.min(r.left-44,window.innerWidth-180)),top:r.bottom+4+155>window.innerHeight?Math.max(8,r.top-180):r.bottom+4});setShowShapeMenu(v=>!v);}} className={`w-5 rounded-r-lg border border-l-0 text-xs ${active?'border-[#0d2140] bg-[#0d2140] text-white':'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>⌄</button>

      </div>;
    }
    return (
      <button
        key={tool.type}
        type="button"
        onClick={() => handleToolClick(tool.type)}
        title={tool.label}
        aria-label={tool.label}
        aria-pressed={selectedTool === tool.type}
        className={`flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[9px] font-semibold md:h-14 md:w-14 md:text-[10px] ${
          selectedTool === tool.type
            ? "bg-[#0d2140] text-white"
            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <ToolIcon
          type={tool.type}
          team1Color={team1Color}
          team2Color={team2Color}
          playerTextColor={playerTextColor}
          team1Shape={team1Shape}
          team2Shape={team2Shape}
          coneColor={coneColor}
          lineColor={lineColor}
        />
        <span className="leading-none">{tool.shortLabel}</span>
      </button>
    );
  }

  function renderLineOptionsButton(placement: "horizontal" | "left" = "horizontal") {
    function toggleLineOptions(event: ReactMouseEvent<HTMLButtonElement>) {
      if (showLineOptions) {
        setShowLineOptions(false);
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      const popupMargin = 8;
      const viewportPadding = 12;
      const popupWidth = lineOptionsPopupSize.width;

      let left =
        placement === "left"
          ? rect.right + popupMargin
          : rect.left + rect.width / 2 - popupWidth / 2;

      left = clamp(
        left,
        viewportPadding,
        Math.max(
          viewportPadding,
          window.innerWidth - popupWidth - viewportPadding,
        ),
      );

      let top =
        placement === "left"
          ? Math.max(viewportPadding, rect.top - 200)
          : rect.bottom + popupMargin;

      if (placement !== "left") {
        top = clamp(
          top,
          viewportPadding,
          Math.max(
            viewportPadding,
            window.innerHeight -
              Math.min(lineOptionsPopupSize.height, window.innerHeight - viewportPadding * 2) -
              viewportPadding,
          ),
        );
      }

      setLineOptionsPopupPosition({ left, top });
      setShowLineOptions(true);
    }

    const popup =
      showLineOptions && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={lineOptionsPopupRef}
              data-line-options-popup="true"
              className="fixed z-[1000] overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-800 shadow-2xl"
              style={{
                left: `${lineOptionsPopupPosition.left}px`,
                top: `${lineOptionsPopupPosition.top}px`,
                width: `${Math.min(
                  lineOptionsPopupSize.width,
                  Math.max(
                    300,
                    window.innerWidth - lineOptionsPopupPosition.left - 12,
                  ),
                )}px`,
                height: `${Math.min(
                  lineOptionsPopupSize.height,
                  Math.max(
                    320,
                    window.innerHeight -
                      lineOptionsPopupPosition.top -
                      12,
                  ),
                )}px`,
                minWidth: "0px",
                minHeight: "320px",
                maxWidth: `calc(100vw - ${lineOptionsPopupPosition.left + 12}px)`,
                maxHeight: `calc(100vh - ${lineOptionsPopupPosition.top + 12}px)`,
              }}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <div className="h-full overflow-y-auto p-4 pb-10">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-bold text-slate-900">Shape Options</div>
                <button
                  type="button"
                  onClick={() => setShowLineOptions(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-lg font-bold text-slate-500 hover:bg-slate-100"
                  aria-label="Close line options"
                >
                  ×
                </button>
              </div>

              <div className="grid grid-cols-[1fr_auto] gap-4">
                <div>
                  <div className="text-xs font-bold text-slate-700">Color</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {presetColors.map((color) => (
                      <button
                        key={`line-popup-${color.value}`}
                        type="button"
                        onClick={() => setLineColor(color.value)}
                        title={color.label}
                        aria-label={`${color.label} line color`}
                        className={`h-7 w-7 rounded-full border-2 ${
                          lineColor.toLowerCase() === color.value.toLowerCase()
                            ? "border-sky-500 ring-2 ring-sky-200"
                            : "border-slate-400"
                        }`}
                        style={{ backgroundColor: color.value }}
                      />
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="color"
                      value={lineColor}
                      onChange={(event) => setLineColor(event.target.value)}
                      className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-1"
                      aria-label="Custom line color"
                    />
                    <input
                      type="text"
                      value={lineColor}
                      onChange={(event) => setLineColor(event.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      aria-label="Line color hex value"
                    />
                  </div>
                </div>

                <div className="w-24 border-l border-slate-200 pl-4">
                  <div className="text-xs font-bold text-slate-700">Thickness</div>
                  <div className="mt-2 flex h-28 justify-center">
                    <input
                      type="range"
                      min="1"
                      max="12"
                      step="1"
                      value={lineWidth}
                      onChange={(event) => setLineWidth(Number(event.target.value))}
                      className="h-28 w-6 cursor-pointer [appearance:slider-vertical]"
                      style={{ writingMode: "vertical-lr", direction: "rtl" }}
                      aria-label="Line thickness"
                    />
                  </div>
                  <div className="mt-1 text-center text-[11px] font-bold text-slate-600">
                    {lineWidth}px
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <span>
                    <span className="block font-bold text-slate-800">Snap To</span>
                    <span className="block text-[10px] font-normal leading-tight text-slate-500">
                      Snap endpoints to nearby line endpoints.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={isSnapToLines}
                    onChange={(event) => setIsSnapToLines(event.target.checked)}
                    className="h-4 w-4"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <span>
                    <span className="block font-bold text-slate-800">Guide</span>
                    <span className="block text-[10px] font-normal leading-tight text-slate-500">
                      Assist with horizontal, vertical, and 45° lines.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={isStraightGuideEnabled}
                    onChange={(event) =>
                      setIsStraightGuideEnabled(event.target.checked)
                    }
                    className="h-4 w-4"
                  />
                </label>
              </div>
              </div>

              <button
                type="button"
                aria-label="Resize Shape Options"
                title="Drag to resize"
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();

                  setLineOptionsResizeState({
                    startClientX: event.clientX,
                    startClientY: event.clientY,
                    startWidth:
                      lineOptionsPopupRef.current?.offsetWidth ??
                      lineOptionsPopupSize.width,
                    startHeight:
                      lineOptionsPopupRef.current?.offsetHeight ??
                      lineOptionsPopupSize.height,
                  });
                }}
                className="absolute bottom-1 right-1 flex h-8 w-8 cursor-nwse-resize items-center justify-center rounded-md border border-slate-300 bg-white text-base font-bold text-slate-500 shadow-sm hover:bg-slate-50"
              >
                ↘
              </button>
            </div>,
            document.body,
          )
        : null;

    return (
      <div className="relative">
        <button
          type="button"
          data-line-options-trigger="true"
          onClick={toggleLineOptions}
          className={`flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[9px] font-semibold md:h-14 md:w-14 md:text-[10px] ${
            showLineOptions
              ? "bg-[#0d2140] text-white"
              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
          title="Shape color, thickness, Snap To, and Guide"
          aria-label="Shape options"
          aria-expanded={showLineOptions}
        >
          <span
            className="h-6 w-6 rounded-full border-2 border-slate-400 shadow-sm"
            style={{ backgroundColor: lineColor }}
          />
          <span className="leading-none">Shape</span>
        </button>

        {popup}
      </div>
    );
  }

  function getDribblePolylinePoints(points: { x: number; y: number }[]) {
    if (points.length < 2) return points;

    const zigSpacing = 0.85;
    const amplitude = 0.4;
    const output: { x: number; y: number }[] = [{ ...points[0] }];
    let remainingToNext = zigSpacing * 0.75;
    let direction = -1;

    for (let index = 0; index < points.length - 1; index += 1) {
      const start = points[index];
      const end = points[index + 1];
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.001) continue;

      const unitX = dx / length;
      const unitY = dy / length;
      const normalX = -unitY;
      const normalY = unitX;
      let consumed = 0;

      while (consumed + remainingToNext < length) {
        consumed += remainingToNext;
        const baseX = start.x + unitX * consumed;
        const baseY = start.y + unitY * consumed;

        output.push({
          x: baseX + normalX * amplitude * direction,
          y: baseY + normalY * amplitude * direction,
        });

        direction *= -1;
        remainingToNext = zigSpacing;
      }

      remainingToNext -= length - consumed;
      if (remainingToNext <= 0.0001) {
        remainingToNext = zigSpacing;
      }
    }

    const endPoint = points[points.length - 1];
    const lastPoint = output[output.length - 1];
    if (!lastPoint || lastPoint.x !== endPoint.x || lastPoint.y !== endPoint.y) {
      output.push({ ...endPoint });
    }

    return output;
  }

  function renderLine(line: PitchLine, isPreview = false) {
    if (line.points.length < 2) {
      return null;
    }

    const renderedPoints =
      line.lineStyle === "dribble"
        ? getDribblePolylinePoints(line.points)
        : line.points;
    const points = renderedPoints
      .map((point) => `${point.x},${point.y}`)
      .join(" ");

    const end = renderedPoints[renderedPoints.length - 1];
    const directionStart =
      line.lineStyle === "dribble"
        ? line.points[0]
        : (renderedPoints[renderedPoints.length - 2] ??
          line.points[line.points.length - 2]);
    const angle = Math.atan2(
      line.points[line.points.length - 1].y - directionStart.y,
      line.points[line.points.length - 1].x - directionStart.x,
    );
    // Arrowheads are part of the activity geometry and must zoom with the
    // pitch, just like the rest of the line and its underlying objects.
    const arrowExtension =
      line.lineStyle === "dribble" ? 1.2 : 0;
    const arrowTip = {
      x: end.x + arrowExtension * Math.cos(angle),
      y: end.y + arrowExtension * Math.sin(angle),
    };
    const arrowLength = 2.5;
    const arrowAngle = Math.PI / 6;

    const arrowPoint1 = {
      x: arrowTip.x - arrowLength * Math.cos(angle - arrowAngle),
      y: arrowTip.y - arrowLength * Math.sin(angle - arrowAngle),
    };

    const arrowPoint2 = {
      x: arrowTip.x - arrowLength * Math.cos(angle + arrowAngle),
      y: arrowTip.y - arrowLength * Math.sin(angle + arrowAngle),
    };

    const strokeColor = isPreview ? lineColor : line.color;
    const strokeWidth = Math.max(
      0.14,
      (isPreview ? lineWidth : line.lineWidth || 4) * 0.1375,
    );
    const dashLength = Math.max(1.2, strokeWidth * 3.25);
    const dashGap = Math.max(1, strokeWidth * 2.5);

    if (line.lineStyle === "rectangle" || line.lineStyle === "circle") {
      const a = line.points[0], b = line.points[line.points.length - 1];
      const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y);
      const width = Math.abs(a.x-b.x), height = Math.abs(a.y-b.y);
      const common = { fill: line.fillColor || "none", stroke: strokeColor, strokeWidth,
        strokeDasharray: line.dashed ? `${dashLength} ${dashGap}` : undefined,
        opacity: isPreview ? 0.75 : 1 };
      const shape = (fill: string) => line.lineStyle === "rectangle"
        ? <rect x={x} y={y} width={width} height={height} {...common} fill={fill} />
        : <ellipse cx={x+width/2} cy={y+height/2} rx={width/2} ry={height/2} {...common} fill={fill} />;
      return <g key={line.id} data-pitch-line-id={isPreview ? undefined : line.id}>
        {line.stripedFill && line.fillColor ? <ShapeStripePattern color={line.fillColor}>{shape}</ShapeStripePattern> : shape(common.fill)}
      </g>;
    }
    return (
      <g key={line.id} data-pitch-line-id={isPreview ? undefined : line.id}>
        <polyline
          points={points}
          fill="none"
          stroke="transparent"
          strokeWidth={Math.max(strokeWidth, 1.5 / Math.max(zoom, 0.01))}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents={isPreview ? "none" : "stroke"}
          data-preview-exclude="true"
        />
        <polyline
          points={points}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={
            line.dashed
              ? `${dashLength} ${dashGap}`
              : undefined
          }
          opacity={isPreview ? 0.75 : 1}
        />

        {(line.arrow) && (
          <>
            {line.lineStyle === "dribble" && (
              <line
                x1={end.x}
                y1={end.y}
                x2={arrowTip.x}
                y2={arrowTip.y}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                opacity={isPreview ? 0.75 : 1}
              />
            )}
            <polyline
              points={`${arrowPoint1.x},${arrowPoint1.y} ${arrowTip.x},${arrowTip.y} ${arrowPoint2.x},${arrowPoint2.y}`}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isPreview ? 0.75 : 1}
            />
          </>
        )}
      </g>
    );
  }

  function renderPlayerObject(object: PitchObject) {
    const fallbackColor = object.type === "team1" ? team1Color : team2Color;
    const fillColor = object.fillColor ?? fallbackColor;
    const size = getObjectPixelSize(object);
    const playerShape =
      object.playerShape ?? (object.type === "team1" ? team1Shape : team2Shape);
    const hitSize = Math.max(size, 44 * pitchObjectScale);
    const fontSize = Math.max(10 * pitchObjectScale, size * 0.42);
    const nameFontSize = Math.max(
      9 * pitchObjectScale,
      (object.nameFontSize ?? (object.size ?? playerDefaultSize) * 0.3) * pitchObjectScale,
    );

    const effectiveDisplayMode =
      object.playerDisplayModeOverride ?? playerDisplayMode;
    const shouldShowNumber =
      effectiveDisplayMode === "number" || effectiveDisplayMode === "both";

    const shouldShowName =
      effectiveDisplayMode === "name" || effectiveDisplayMode === "both";

    const displayName = object.playerName?.trim();

    return (
      <div
        key={object.id}
        className={`absolute z-20 flex flex-col items-center justify-center ${
          isObjectSelected(object.id)
            ? "rounded-lg ring-4 ring-yellow-400 ring-offset-2 ring-offset-transparent"
            : ""
        }`}
        style={{
          left: `${object.x}%`,
          top: `${object.y}%`,
          width: `${hitSize}px`,
          minHeight: `${hitSize}px`,
          transform: "translate(-50%, -50%)",
          transition: isPlayingAnimation
            ? `left ${Math.max(250, playbackFrame.durationMs)}ms linear, top ${Math.max(250, playbackFrame.durationMs)}ms linear`
            : undefined,
        }}
      >
        <button
          type="button"
          data-pitch-object-id={object.id}
          onPointerDown={(event) => startDraggingObject(event, object.id)}
          onClick={(event) => {
            event.stopPropagation();
          }}
          onDoubleClick={(event) => {
            event.stopPropagation();
            openObjectEditor(object.id);
          }}
          onContextMenu={(event) =>
            openObjectEditorFromContextMenu(event, object.id)
          }
          className="flex items-center justify-center border-2 border-black font-bold shadow-sm"
          style={{
            width: `${size}px`,
            height: `${size}px`,
            fontSize: `${fontSize}px`,
            backgroundColor: fillColor,
            color: object.textColor ?? playerTextColor,
            borderRadius:
              playerShape === "circle"
                ? "9999px"
                : playerShape === "square"
                  ? "8px"
                  : "0",
            clipPath:
              playerShape === "triangle"
                ? "polygon(50% 0%, 100% 100%, 0% 100%)"
                : playerShape === "diamond"
                  ? "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
                  : undefined,
          }}
          title="Drag to move. Double-click to edit."
        >
          {shouldShowNumber ? object.label : ""}
        </button>

        {shouldShowName && displayName && (
          <div
            className="pointer-events-none mt-1 max-w-[90px] rounded bg-white/85 px-1 text-center font-bold leading-tight text-slate-900 shadow-sm"
            style={{
              fontSize: `${nameFontSize}px`,
            }}
          >
            {displayName}
          </div>
        )}
      </div>
    );
  }

  function getAssetForObject(type: ObjectToolType) {
    switch (type) {
      case "ball":
        return ASSETS.ball;
      case "mannequin":
        return ASSETS.mannequin;
      case "miniGoal":
        return ASSETS.miniGoal;
      case "fullGoal":
        return ASSETS.fullGoal;
      default:
        return "";
    }
  }

  function renderConeObject(object: PitchObject) {
    const size = getObjectPixelSize(object);
    const hitSize = Math.max(size, 44 * pitchObjectScale);
    const fillColor = object.fillColor ?? coneColor;

    return (
      <button
        key={object.id}
        type="button"
        data-pitch-object-id={object.id}
          onPointerDown={(event) => startDraggingObject(event, object.id)}
        onClick={(event) => {
          event.stopPropagation();
        }}
        onDoubleClick={(event) => {
          event.stopPropagation();
          openObjectEditor(object.id);
        }}
        onContextMenu={(event) =>
          openObjectEditorFromContextMenu(event, object.id)
        }
        className={`absolute z-20 flex touch-none items-center justify-center bg-transparent p-0 ${
          isObjectSelected(object.id)
            ? "ring-4 ring-yellow-400 ring-offset-2 ring-offset-transparent"
            : ""
        }`}
        style={{
          left: `${object.x}%`,
          top: `${object.y}%`,
          transition: isPlayingAnimation
            ? `left ${Math.max(250, playbackFrame.durationMs)}ms linear, top ${Math.max(250, playbackFrame.durationMs)}ms linear`
            : undefined,
          width: `${hitSize}px`,
          height: `${hitSize}px`,
          transform: "translate(-50%, -50%)",
        }}
        title="Drag to move. Double-click to edit."
      >
        <span
          style={{
            width: `${size}px`,
            height: `${size}px`,
          }}
        >
          <ConeIcon className="h-full w-full" color={fillColor} />
        </span>
      </button>
    );
  }

  function renderAssetObject(object: PitchObject) {
    const assetPath = getAssetForObject(object.type);

    if (!assetPath) {
      return null;
    }

    const width = getObjectPixelSize(object);

    const height =
      object.type === "mannequin"
        ? width * 1.6
        : object.type === "miniGoal"
          ? width * 0.625
          : object.type === "fullGoal"
            ? width * 0.5
            : width;

    const hitWidth = Math.max(width, 44 * pitchObjectScale);
    const hitHeight = Math.max(height, 44 * pitchObjectScale);

    return (
      <button
        key={object.id}
        type="button"
        data-pitch-object-id={object.id}
          onPointerDown={(event) => startDraggingObject(event, object.id)}
        onClick={(event) => {
          event.stopPropagation();
        }}
        onDoubleClick={(event) => {
          event.stopPropagation();
          openObjectEditor(object.id);
        }}
        onContextMenu={(event) =>
          openObjectEditorFromContextMenu(event, object.id)
        }
        className={`absolute z-20 flex touch-none items-center justify-center bg-transparent p-0 ${
          isObjectSelected(object.id)
            ? "ring-4 ring-yellow-400 ring-offset-2 ring-offset-transparent"
            : ""
        }`}
        style={{
          left: `${object.x}%`,
          top: `${object.y}%`,
          transition: isPlayingAnimation
            ? `left ${Math.max(250, playbackFrame.durationMs)}ms linear, top ${Math.max(250, playbackFrame.durationMs)}ms linear`
            : undefined,
          width: `${hitWidth}px`,
          height: `${hitHeight}px`,
          transform: `translate(-50%, -50%) rotate(${object.rotation}deg)`,
        }}
        title="Drag to move. Double-click to edit."
      >
        <img
          src={assetPath}
          alt={object.type}
          draggable={false}
          className="object-contain drop-shadow-sm"
          style={{
            width: `${width}px`,
            height: `${height}px`,
          }}
        />
      </button>
    );
  }

  function renderTextBoxObject(object: PitchObject) {
    const width = getObjectPixelSize(object);
    const fontSize = (object.fontSize ?? 20) * pitchObjectScale;
    const hitWidth = Math.max(width, 60 * pitchObjectScale);
    const hitHeight = Math.max(fontSize + 18 * pitchObjectScale, 44 * pitchObjectScale);

    return (
      <button
        key={object.id}
        type="button"
        data-pitch-object-id={object.id}
          onPointerDown={(event) => startDraggingObject(event, object.id)}
        onClick={(event) => {
          event.stopPropagation();
        }}
        onDoubleClick={(event) => {
          event.stopPropagation();
          openObjectEditor(object.id);
        }}
        onContextMenu={(event) =>
          openObjectEditorFromContextMenu(event, object.id)
        }
        className={`absolute z-20 flex touch-none items-center justify-center whitespace-pre-wrap break-words rounded-lg border border-slate-500/40 bg-white/70 px-2 py-1 text-center font-bold leading-tight shadow-sm ${
          isObjectSelected(object.id)
            ? "ring-4 ring-yellow-400 ring-offset-2 ring-offset-transparent"
            : ""
        }`}
        style={{
          left: `${object.x}%`,
          top: `${object.y}%`,
          transition: isPlayingAnimation
            ? `left ${Math.max(250, playbackFrame.durationMs)}ms linear, top ${Math.max(250, playbackFrame.durationMs)}ms linear`
            : undefined,
          width: `${hitWidth}px`,
          minHeight: `${hitHeight}px`,
          transform: "translate(-50%, -50%)",
          color: object.textColor ?? "#111827",
          fontSize: `${fontSize}px`,
        }}
        title="Drag to move. Double-click to edit."
      >
        {object.textContent?.trim() || "Text"}
      </button>
    );
  }

  function renderObject(object: PitchObject) {
    if (object.type === "team1" || object.type === "team2") {
      return renderPlayerObject(object);
    }

    if (object.type === "cone") {
      return renderConeObject(object);
    }

    if (object.type === "textBox") {
      return renderTextBoxObject(object);
    }

    return renderAssetObject(object);
  }

  function renderSelectedObjectPitchControls() {
    if (!selectedObject) {
      return null;
    }

    const objectHeight = getObjectPixelHeight(selectedObject);
    const controlsOffset = objectHeight / 2 + 14;
    const sizeValue =
      selectedObject.size ?? getDefaultObjectSize(selectedObject.type);
    const sizeRange = getSizeRange(selectedObject.type);

    const panelX = clamp(selectedObject.x, 20, 80);
    const shouldOpenAbove = selectedObject.y > 62;

    const panelTop = shouldOpenAbove
      ? `calc(${selectedObject.y}% - ${objectHeight / 2 + 14}px)`
      : `calc(${selectedObject.y}% + ${controlsOffset}px)`;

    const panelTransform = shouldOpenAbove
      ? "translate(-50%, -100%)"
      : "translateX(-50%)";

    const supportsColor =
      selectedObject.type === "team1" ||
      selectedObject.type === "team2" ||
      selectedObject.type === "cone" ||
      selectedObject.type === "textBox";

    const supportsPlayerFields =
      selectedObject.type === "team1" || selectedObject.type === "team2";

    const selectedPlayerShape =
      selectedObject.playerShape ??
      (selectedObject.type === "team1" ? team1Shape : team2Shape);

    const colorValue =
      selectedObject.type === "textBox"
        ? (selectedObject.textColor ?? "#111827")
        : (selectedObject.fillColor ??
          (selectedObject.type === "team1"
            ? team1Color
            : selectedObject.type === "team2"
              ? team2Color
              : coneColor));

    return (
      <div
        data-preview-exclude="true"
        className="absolute z-40 w-44 rounded-xl border border-slate-300 bg-white/95 p-3 text-slate-800 shadow-xl backdrop-blur md:w-52"
        style={{
          left: `${panelX}%`,
          top: panelTop,
          transform: panelTransform,
        }}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 md:text-[11px]">
            {getObjectDisplayName(selectedObject.type)}
          </div>

          <div className="flex items-center gap-1">
            {(selectedObject.type === "miniGoal" ||
              selectedObject.type === "fullGoal") && (
              <button
                type="button"
                onClick={() => rotateObject(selectedObject.id)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                title="Rotate"
              >
                ↻
              </button>
            )}

            <button
              type="button"
              onClick={() => deleteObject(selectedObject.id)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-red-700 bg-red-600 text-white shadow-sm hover:bg-red-700"
              title="Delete this object"
            >
              <SmallTrashIcon />
            </button>

            <button
              type="button"
              onClick={() => setSelectedObjectId(null)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
              title="Close controls"
            >
              ×
            </button>
          </div>
        </div>

        <label className="block text-[11px] font-semibold text-slate-600">
          Size: {sizeValue}px
        </label>

        <input
          type="range"
          min={sizeRange.min}
          max={sizeRange.max}
          step="1"
          value={sizeValue}
          onChange={(event) =>
            updateObjectSize(selectedObject.id, Number(event.target.value))
          }
          className="mt-1 w-full"
        />

        {supportsColor && (
          <div className="mt-2">
            <label className="block text-[11px] font-semibold text-slate-600">
              {supportsPlayerFields ? "Shape Color" : "Color"}
            </label>

            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={colorValue}
                onChange={(event) =>
                  selectedObject.type === "textBox"
                    ? updateObjectTextColor(
                        selectedObject.id,
                        event.target.value,
                      )
                    : updateObjectColor(selectedObject.id, event.target.value)
                }
                className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-1"
              />

              <input
                type="text"
                value={colorValue}
                onChange={(event) =>
                  selectedObject.type === "textBox"
                    ? updateObjectTextColor(
                        selectedObject.id,
                        event.target.value,
                      )
                    : updateObjectColor(selectedObject.id, event.target.value)
                }
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          </div>
        )}

        {supportsPlayerFields && (
          <div className="mt-2">
            <label className="block text-[11px] font-semibold text-slate-600">
              Shape
            </label>

            <select
              value={selectedPlayerShape}
              onChange={(event) =>
                updatePlayerShape(
                  selectedObject.id,
                  event.target.value as PlayerShape,
                )
              }
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="circle">Circle</option>
              <option value="triangle">Triangle</option>
              <option value="square">Square</option>
              <option value="diamond">Diamond</option>
            </select>
          </div>
        )}

        {supportsPlayerFields && (
          <div className="mt-2">
            <label className="block text-[11px] font-semibold text-slate-600">
              Number Text Color
            </label>

            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={selectedObject.textColor ?? playerTextColor}
                onChange={(event) =>
                  updateObjectTextColor(selectedObject.id, event.target.value)
                }
                className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-1"
              />

              <input
                type="text"
                value={selectedObject.textColor ?? playerTextColor}
                onChange={(event) =>
                  updateObjectTextColor(selectedObject.id, event.target.value)
                }
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          </div>
        )}

        {supportsPlayerFields && (
          <div className="mt-2">
            <label className="block text-[11px] font-semibold text-slate-600">
              Display
            </label>

            <select
              value={
                selectedObject.playerDisplayModeOverride ?? playerDisplayMode
              }
              onChange={(event) =>
                updatePlayerDisplayMode(
                  selectedObject.id,
                  event.target.value as PlayerDisplayMode,
                )
              }
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="number">Number</option>
              <option value="name">Name</option>
              <option value="both">Both</option>
              <option value="none">None</option>
            </select>
          </div>
        )}

        {supportsPlayerFields && (
          <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Number
              </label>

              <input
                type="text"
                value={selectedObject.label ?? ""}
                onChange={(event) =>
                  updatePlayerNumber(selectedObject.id, event.target.value)
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Name
              </label>

              <input
                type="text"
                value={selectedObject.playerName ?? ""}
                onChange={(event) =>
                  updatePlayerName(selectedObject.id, event.target.value)
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          </div>
        )}

        {selectedObject.type === "textBox" && (
          <div className="mt-2 grid grid-cols-1 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Text
              </label>

              <textarea
                value={selectedObject.textContent ?? ""}
                onChange={(event) =>
                  updateTextContent(selectedObject.id, event.target.value)
                }
                className="mt-1 min-h-16 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Font Size: {selectedObject.fontSize ?? 20}px
              </label>

              <input
                type="range"
                min="10"
                max="60"
                step="1"
                value={selectedObject.fontSize ?? 20}
                onChange={(event) =>
                  updateTextFontSize(
                    selectedObject.id,
                    Number(event.target.value),
                  )
                }
                className="mt-1 w-full"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  const playbackFrame = frames[playbackFrameIndex] ?? frames[0];
  const displayedObjects = isPlayingAnimation ? playbackFrame.objects : objects;
  const displayedLines = isPlayingAnimation ? playbackFrame.lines : lines;

  return (
    <div className="grid gap-2">
      <section
        ref={controlBarRef}
        className={`rounded-xl bg-white p-2 shadow-sm md:p-3 ${
          (isControlBarPinned || !isToolbarOnLeft)
            ? "sticky top-[72px] z-[60] border border-slate-200 shadow-lg"
            : ""
        }`}
      >
        {showActivityTabs && (
          <div className="mb-1 rounded-lg border border-slate-200 bg-slate-50 p-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={openFrameManager}
                disabled={isPlayingAnimation}
                className="mr-0.5 flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 bg-white text-[#0d2140] shadow-sm hover:bg-slate-100 disabled:opacity-40"
                title="Open Frame Manager"
                aria-label="Open Frame Manager"
              >
                <FrameManagerIcon className="h-4 w-4" />
              </button>
              {frames.map((frame, index) => (
                <div
                  key={frame.id}
                  className="flex items-center overflow-hidden rounded-md border border-slate-300 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => switchFrame(frame.id)}
                    onDoubleClick={() => renameFrame(frame.id)}
                    disabled={isPlayingAnimation}
                    className={`px-2 py-1 text-xs font-bold ${
                      frame.id === activeFrameId && !isPlayingAnimation
                        ? "bg-[#0d2140] text-white"
                        : isPlayingAnimation && index === playbackFrameIndex
                          ? "bg-emerald-600 text-white"
                          : "text-slate-700 hover:bg-slate-100"
                    }`}
                    title="Click to open. Double-click to rename."
                  >
                    {frame.name}
                  </button>
                  {showAnimationDurations && (
                    <input
                      type="number"
                      min="250"
                      max="10000"
                      step="250"
                      value={frame.durationMs}
                      onChange={(event) =>
                        updateFrameDuration(
                          frame.id,
                          Number(event.target.value),
                        )
                      }
                      disabled={isPlayingAnimation}
                      className="w-16 border-l border-slate-200 px-1.5 py-1 text-[10px] text-slate-600"
                      title="Animation duration in milliseconds"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => deleteFrame(frame.id)}
                    disabled={isPlayingAnimation || frames.length === 1}
                    className="border-l border-slate-200 px-1.5 py-1 text-[10px] font-bold text-red-600 disabled:text-slate-300"
                    title="Delete tab"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addFrame}
                disabled={isPlayingAnimation}
                className="rounded-md bg-[#0d2140] px-2 py-1 text-xs font-bold text-white disabled:opacity-50"
              >
                + New Tab
              </button>
              <button
                type="button"
                onClick={toggleAnimationPlayback}
                className={`rounded-md px-2 py-1 text-xs font-bold text-white ${
                  isPlayingAnimation ? "bg-red-600" : "bg-emerald-600"
                }`}
              >
                {isPlayingAnimation ? "Stop Animation" : "Play Animation"}
              </button>
            </div>
            <p className="mt-1 text-[10px] leading-tight text-slate-500">
              New tabs copy the most recent tab and preserve object IDs so
              movement can animate between tabs. Animation plays once and stops
              on the final tab.
            </p>
          </div>
        )}
        <div className="md:hidden">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setMobileToolGroup("objects")}
              className={`rounded-lg border px-3 py-2 text-sm font-bold ${
                mobileToolGroup === "objects"
                  ? "border-[#0d2140] bg-[#0d2140] text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              Objects
            </button>

            <button
              type="button"
              onClick={() => setMobileToolGroup("draw")}
              className={`rounded-lg border px-3 py-2 text-sm font-bold ${
                mobileToolGroup === "draw"
                  ? "border-[#0d2140] bg-[#0d2140] text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              Draw
            </button>

            <button
              type="button"
              onClick={() => setMobileToolGroup("settings")}
              className={`rounded-lg border px-3 py-2 text-sm font-bold ${
                mobileToolGroup === "settings"
                  ? "border-[#0d2140] bg-[#0d2140] text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              Settings
            </button>
          </div>

          {mobileToolGroup !== "settings" && (
            <div className="mt-3 flex flex-wrap gap-2">
              {mobileVisibleTools.map((tool) => renderToolButton(tool))}{mobileToolGroup === "draw" && renderExtraTools()}

              {mobileToolGroup === "draw" && (
                <>
                  {renderLineOptionsButton("horizontal")}
                  <label className="flex h-14 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-slate-300 text-[10px] font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={isDashed}
                      onChange={(event) => setIsDashed(event.target.checked)}
                    />
                    Dashed
                  </label>

                  <label className="flex h-14 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-slate-300 text-[10px] font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={isArrow}
                      onChange={(event) => setIsArrow(event.target.checked)}
                    />
                    Arrow
                  </label>
                </>
              )}
            </div>
          )}

          {mobileToolGroup === "settings" && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowToolbarSettings((current) => !current)}
                className={`h-12 rounded-lg px-4 text-sm font-bold ${
                  showToolbarSettings
                    ? "bg-[#0d2140] text-white"
                    : "border border-slate-300 bg-white text-slate-700"
                }`}
              >
                Toolbar Settings
              </button>
            </div>
          )}
        </div>

        {!isToolbarOnLeft && (
          <div className="hidden flex-wrap items-center gap-2 md:flex">
            {tools.map((tool) => renderToolButton(tool))}{renderExtraTools()}
            {renderLineOptionsButton("horizontal")}

            <div className="mx-1 hidden h-10 w-px bg-slate-200 sm:block" />

            <label className="flex h-16 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isDashed}
                onChange={(event) => setIsDashed(event.target.checked)}
              />
              Dashed
            </label>

            <label className="flex h-16 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isArrow}
                onChange={(event) => setIsArrow(event.target.checked)}
              />
              Arrow
            </label>

            <button
              type="button"
              onClick={() => setShowToolbarSettings((current) => !current)}
              className={`flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg text-xs font-semibold ${
                showToolbarSettings
                  ? "bg-[#0d2140] text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <svg
                viewBox="0 0 32 32"
                className="h-7 w-7"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="16"
                  cy="16"
                  r="4"
                  stroke="currentColor"
                  strokeWidth="2.5"
                />
                <path
                  d="M16 4V8M16 24V28M4 16H8M24 16H28M7.5 7.5L10.4 10.4M21.6 21.6L24.5 24.5M24.5 7.5L21.6 10.4M10.4 21.6L7.5 24.5"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
              <span>Settings</span>
            </button>
          </div>
        )}

        {showToolbarSettings && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-800">
                Toolbar Settings
              </h3>

              <button
                type="button"
                onClick={() => setShowToolbarSettings(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <label className="mt-4 flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isToolbarOnLeft}
                onChange={(event) => setIsToolbarOnLeft(event.target.checked)}
              />
              Move toolbar to the left of the pitch
            </label>

            <label className="mt-3 flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={showAnimationDurations}
                onChange={(event) =>
                  setShowAnimationDurations(event.target.checked)
                }
              />
              Show animation duration controls in milliseconds
            </label>

            <label className="mt-3 flex items-start gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
              <input type="checkbox" className="mt-1" checked={addElementsToPreviousSlides}
                onChange={event => setAddElementsToPreviousSlides(event.target.checked)} />
              <span>
                <span className="block font-semibold">Add new elements to previous slides</span>
                <span className="mt-1 block text-xs font-normal text-slate-600">When creating an animation, add new or duplicated elements to all earlier slides at the same position. Existing elements and later slides are unchanged.</span>
              </span>
            </label>

            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
              <label className="text-sm font-semibold text-slate-700">
                Default Frame Duration: {defaultFrameDurationMs} ms
              </label>
              <input
                type="range"
                min="250"
                max="10000"
                step="250"
                value={defaultFrameDurationMs}
                onChange={(event) =>
                  setDefaultFrameDurationMs(
                    clamp(Number(event.target.value), 250, 10000),
                  )
                }
                className="mt-3 w-full"
              />
              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>250 ms</span>
                <span>10,000 ms</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                New frames use this duration. Duplicated frames keep the
                duration of the source frame.
              </p>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <label className="text-sm font-semibold text-slate-700">
                  Team 1 Default Shape
                </label>

                <select
                  value={team1Shape}
                  onChange={(event) =>
                    setTeam1Shape(event.target.value as PlayerShape)
                  }
                  className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="circle">Circle</option>
                  <option value="triangle">Triangle</option>
                  <option value="square">Square</option>
                  <option value="diamond">Diamond</option>
                </select>

                <button
                  type="button"
                  onClick={() =>
                    applyShapeToExistingPlayers(
                      "team1",
                      team1Shape,
                      "Team 1 shape applied to existing Team 1 players.",
                    )
                  }
                  className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Apply to Existing Team 1
                </button>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <label className="text-sm font-semibold text-slate-700">
                  Team 2 Default Shape
                </label>

                <select
                  value={team2Shape}
                  onChange={(event) =>
                    setTeam2Shape(event.target.value as PlayerShape)
                  }
                  className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="circle">Circle</option>
                  <option value="triangle">Triangle</option>
                  <option value="square">Square</option>
                  <option value="diamond">Diamond</option>
                </select>

                <button
                  type="button"
                  onClick={() =>
                    applyShapeToExistingPlayers(
                      "team2",
                      team2Shape,
                      "Team 2 shape applied to existing Team 2 players.",
                    )
                  }
                  className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Apply to Existing Team 2
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-4">
              <ColorSetting
                label="Team 1 Circle Color"
                value={team1Color}
                onChange={setTeam1Color}
                buttonPrefix="team1"
                footer={
                  <button
                    type="button"
                    onClick={() =>
                      applyColorToExistingObjects(
                        ["team1"],
                        team1Color,
                        "Team 1 color applied to existing Team 1 players.",
                      )
                    }
                    className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Apply to Existing Team 1
                  </button>
                }
              />

              <ColorSetting
                label="Team 2 Circle Color"
                value={team2Color}
                onChange={setTeam2Color}
                buttonPrefix="team2"
                footer={
                  <button
                    type="button"
                    onClick={() =>
                      applyColorToExistingObjects(
                        ["team2"],
                        team2Color,
                        "Team 2 color applied to existing Team 2 players.",
                      )
                    }
                    className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Apply to Existing Team 2
                  </button>
                }
              />

              <ColorSetting
                label="Player Number Text Color"
                value={playerTextColor}
                onChange={setPlayerTextColor}
                buttonPrefix="player-text"
                footer={
                  <button
                    type="button"
                    onClick={() =>
                      applyTextColorToExistingPlayers(
                        playerTextColor,
                        "Player number text color applied to existing players.",
                      )
                    }
                    className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Apply to Existing Players
                  </button>
                }
              />

              <ColorSetting
                label="Cone Color"
                value={coneColor}
                onChange={setConeColor}
                buttonPrefix="cone"
                footer={
                  <button
                    type="button"
                    onClick={() =>
                      applyColorToExistingObjects(
                        ["cone"],
                        coneColor,
                        "Cone color applied to existing cones.",
                      )
                    }
                    className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Apply to Existing Cones
                  </button>
                }
              />

              <ColorSetting
                label="Line Color"
                value={lineColor}
                onChange={setLineColor}
                buttonPrefix="line"
                footer={
                  <p className="mt-3 text-xs text-slate-500">
                    New lines will use this color. Existing lines keep the color
                    they were drawn with.
                  </p>
                }
              />

              <SizeSetting
                label="Line Thickness"
                value={lineWidth}
                min={1}
                max={12}
                onChange={setLineWidth}
                onApply={() => {
                  setLines((currentLines) =>
                    currentLines.map((line) => ({ ...line, lineWidth })),
                  );
                  setMessage("Line thickness applied to existing lines.");
                }}
              />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-4">
              <SizeSetting
                label="Player Default Size"
                value={playerDefaultSize}
                min={12}
                max={72}
                onChange={setPlayerDefaultSize}
                onApply={() =>
                  applySizeToExistingObjects(
                    ["team1", "team2"],
                    playerDefaultSize,
                    "Player size applied to existing players.",
                  )
                }
              />

              <SizeSetting
                label="Cone Default Size"
                value={coneDefaultSize}
                min={8}
                max={52}
                onChange={setConeDefaultSize}
                onApply={() =>
                  applySizeToExistingObjects(
                    ["cone"],
                    coneDefaultSize,
                    "Cone size applied to existing cones.",
                  )
                }
              />

              <SizeSetting
                label="Mannequin Default Size"
                value={mannequinDefaultSize}
                min={12}
                max={110}
                onChange={setMannequinDefaultSize}
                onApply={() =>
                  applySizeToExistingObjects(
                    ["mannequin"],
                    mannequinDefaultSize,
                    "Mannequin size applied to existing mannequins.",
                  )
                }
              />

              <SizeSetting
                label="Soccer Ball Default Size"
                value={ballDefaultSize}
                min={14}
                max={64}
                onChange={setBallDefaultSize}
                onApply={() =>
                  applySizeToExistingObjects(
                    ["ball"],
                    ballDefaultSize,
                    "Soccer ball size applied to existing soccer balls.",
                  )
                }
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold text-slate-700">
            Pitch Background
          </label>

          <select
            value={selectedPitchBackground}
            onChange={(event) =>
              setSelectedPitchBackground(
                event.target.value as PitchBackgroundType,
              )
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
          >
            {pitchBackgrounds.map((background) => (
              <option key={background.type} value={background.type}>
                {background.label}
              </option>
            ))}
          </select>

          <input ref={traceUploadRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={event => void chooseTraceImage(event.target.files?.[0])} />


          <label className="text-sm font-semibold text-slate-700 md:ml-4">
            Player Display Mode
          </label>

          <select
            value={playerDisplayMode}
            onChange={(event) =>
              setPlayerDisplayMode(event.target.value as PlayerDisplayMode)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
          >
            <option value="number">Number inside circle</option>
            <option value="name">Player name below circle</option>
            <option value="both">Number and player name</option>
            <option value="none">None</option>
          </select>

          <button
            type="button"
            onClick={() => setShowActivityTabs((current) => !current)}
            aria-expanded={showActivityTabs}
            className={`flex h-14 w-16 flex-col items-center justify-center gap-0.5 rounded-lg border text-[11px] font-bold transition ${
              showActivityTabs
                ? "border-[#0d2140] bg-[#0d2140] text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
            title={
              showActivityTabs ? "Hide Activity Tabs" : "Show Activity Tabs"
            }
          >
            <MovieCameraIcon />
            <span className="leading-none">Animate</span>
          </button>

          <button
            type="button"
            onClick={undoPitchChange}
            disabled={undoStack.length === 0}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Undo
          </button>

          <button
            type="button"
            onClick={redoPitchChange}
            disabled={redoStack.length === 0}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Redo
          </button>

          {initialActivity?.id && (
            <Link
              href={`/activity/${initialActivity.id}`}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Back to Activity
            </Link>
          )}

          <button
            type="button"
            onClick={openSavePanel}
            className="rounded-lg border border-green-300 bg-white px-4 py-2 text-sm font-bold text-green-700 hover:bg-green-50"
          >
            Save
          </button>

          <button
            type="button"
            onClick={() => setIsControlBarPinned((current) => !current)}
            aria-pressed={isControlBarPinned}
            title={
              isControlBarPinned
                ? "Unpin controls from top"
                : "Pin controls to top"
            }
            className={`ml-auto flex h-12 w-12 items-center justify-center rounded-lg border transition ${
              isControlBarPinned
                ? "border-sky-500 bg-sky-500 text-white shadow-sm"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <PinIcon pinned={isControlBarPinned} />
          </button>
        </div>

      </section>

      <section
        ref={pitchSectionRef}
        onScroll={isPitchPoppedOut ? updatePopOutToolbar : undefined}
        className={
          isPitchPoppedOut
            ? "fixed z-[220] flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-300 bg-white p-2 shadow-2xl"
            : "overflow-visible rounded-xl bg-white p-1 shadow-sm md:p-2"
        }
        style={
          isPitchPoppedOut
            ? {
                left: `${popOutPosition.left}px`,
                top: `${popOutPosition.top}px`,
                width: popOutSize.width,
                height: popOutSize.height,
              }
            : undefined
        }
      >
        {isPitchPoppedOut && (
          <div
            data-popout-header="true"
            onPointerDown={startDraggingPitchPopOut}
            className={`sticky top-0 z-[240] mb-1 flex h-8 shrink-0 cursor-move touch-none items-center justify-between rounded-md border border-slate-300 bg-slate-100 px-2 shadow-sm ${
              popOutDragState ? "select-none bg-slate-200" : ""
            }`}
            title="Drag to move the pop-out window"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
              <span aria-hidden="true">⋮⋮</span>
              <span>Activity Pitch</span>

            </div>

            <div className="flex items-center gap-2">
            <button type="button" title="Reset pop-out layout" aria-label="Reset pop-out layout"
              onPointerDown={event=>event.stopPropagation()}
              onClick={()=>applyPopOutLayout(defaultPopOutLayout())}
              className="rounded px-2 py-0.5 text-base text-slate-700 hover:bg-slate-200">↺</button>
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={returnPitchToPage}
              className="rounded border border-sky-600 bg-sky-600 px-3 py-0.5 text-xs font-bold text-white transition hover:bg-sky-700"
            >
              Return
            </button>
            </div>
          </div>
        )}

        {propagationNotice && typeof document !== "undefined" && createPortal(
          <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[10002] max-w-[calc(100vw-24px)] -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-center text-sm font-medium text-white shadow-lg">
            {propagationNotice.text}
          </div>, document.body)}
        {showShapeMenu && typeof document!=="undefined" && createPortal(<div data-draw-menu className="fixed z-[10000] w-44 rounded-lg border border-slate-300 bg-white p-1 shadow-xl" style={drawMenuPosition}>{(["line","rectangle","circle","freehand","dribble"] as ShapeStyle[]).map(style=><button key={style} type="button" onClick={()=>chooseShape(style)} className="block w-full rounded px-3 py-2 text-left text-sm text-slate-800 hover:bg-sky-100">{{line:"Line",rectangle:"Rectangle",circle:"Circle",freehand:"Free Line",dribble:"Dribble Line"}[style]}</button>)}</div>,document.body)}
        {traceControlsOpen && traceReference && typeof document!=="undefined" && createPortal(
          <div data-preview-exclude="true" className="fixed z-[10001] flex w-64 max-w-[calc(100vw-16px)] flex-col gap-2 rounded-lg border border-sky-200 bg-white p-3 text-xs text-slate-700 shadow-xl" style={tracePanelPosition}>
            <div className="flex items-center gap-2"><span className="flex-1 cursor-move touch-none font-bold text-sky-900" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const x=e.clientX-tracePanelPosition.left,y=e.clientY-tracePanelPosition.top;const el=e.currentTarget;const move=(ev:globalThis.PointerEvent)=>setTracePanelPosition({left:clamp(ev.clientX-x,0,Math.max(0,window.innerWidth-256)),top:clamp(ev.clientY-y,0,Math.max(0,window.innerHeight-48))});const stop=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',stop);el.removeEventListener('pointercancel',stop);};el.addEventListener('pointermove',move);el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop);}}>⠿ Trace Image</span><button type="button" onClick={()=>setTraceCollapsed(v=>!v)}>{traceCollapsed?'Expand':'Collapse'}</button><button type="button" onClick={()=>setTraceControlsOpen(false)}>×</button></div>
            {!traceCollapsed && <>
            <label className="inline-flex shrink-0 items-center gap-1.5 font-medium">
              <input type="checkbox" checked={showTraceReference} onChange={event => setShowTraceReference(event.target.checked)} /> Show
            </label>
            <label className="inline-flex items-center gap-2 whitespace-nowrap">
              <span>Opacity {Math.round(traceReference.opacity * 100)}%</span>
              <input aria-label="Reference image opacity" type="range" min="10" max="100" className="w-20 accent-sky-600" value={Math.round(traceReference.opacity * 100)} onChange={event => updateTraceReference(v => ({...v, opacity: Number(event.target.value)/100}))}/>
            </label>
            <label className="inline-flex items-center gap-1 whitespace-nowrap">Scale
              <input aria-label="Reference image scale percentage" type="number" min="30" max="250" className="w-14 rounded border border-slate-300 bg-white px-1.5 py-1" value={Math.round(traceReference.scale*100)} onChange={event => updateTraceReference(v => ({...v, scale: Math.max(.3, Math.min(2.5, Number(event.target.value)/100 || 1))}))}/>%
            </label>
            <label className="inline-flex items-center gap-1 whitespace-nowrap">X
              <input aria-label="Reference image horizontal offset" type="number" min="-100" max="100" className="w-14 rounded border border-slate-300 bg-white px-1.5 py-1" value={traceReference.offsetX} onChange={event => updateTraceReference(v => ({...v, offsetX: Math.max(-100, Math.min(100, Number(event.target.value)||0))}))}/>%
            </label>
            <label className="inline-flex items-center gap-1 whitespace-nowrap">Y
              <input aria-label="Reference image vertical offset" type="number" min="-100" max="100" className="w-14 rounded border border-slate-300 bg-white px-1.5 py-1" value={traceReference.offsetY} onChange={event => updateTraceReference(v => ({...v, offsetY: Math.max(-100, Math.min(100, Number(event.target.value)||0))}))}/>%
            </label>
            <div className="flex items-center gap-2 lg:ml-auto">
              <button type="button" className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold hover:bg-slate-50" onClick={() => traceUploadRef.current?.click()}>Replace</button>
              <button type="button" className="rounded border px-2 py-1" onClick={()=>{updateTraceReference(v=>({...v,opacity:.45,scale:1,offsetX:0,offsetY:0}));setShowTraceReference(true);}}>Reset</button>
              <button type="button" className="rounded border border-red-300 bg-white px-2 py-1 font-semibold text-red-700 hover:bg-red-50" onClick={removeTraceReference}>Remove</button>
            </div></>}
          </div>,document.body
        )}
        {traceError && <p role="alert" className="mb-2 text-sm text-red-700">{traceError}</p>}
        {isPitchPoppedOut && (
          <div className="mb-1 flex shrink-0 items-center gap-1 overflow-x-auto rounded border border-slate-200 p-1 md:hidden" onWheel={event=>event.stopPropagation()}>
            {tools.map(tool=>renderToolButton(tool))}{renderExtraTools()}
            {renderLineOptionsButton("horizontal")}
            <label className="flex shrink-0 items-center gap-1 px-1 text-xs"><input type="checkbox" checked={isDashed} onChange={event=>setIsDashed(event.target.checked)}/>Dashed</label>
            <label className="flex shrink-0 items-center gap-1 px-1 text-xs"><input type="checkbox" checked={isArrow} onChange={event=>setIsArrow(event.target.checked)}/>Arrow</label>
          </div>
        )}

        <div
          ref={pitchControlsBoundaryRef}
          className={`relative mx-auto flex max-w-full justify-center overflow-visible rounded-xl border border-slate-200 bg-slate-100 ${isPitchPoppedOut ? "min-h-0 w-full flex-1" : ""}`}
          onWheel={handleWheel}
        >
          {(() => {
            const docked = dockedPitchControls.isDocked && !isPitchPoppedOut;
            const controls = (
              <div data-ab3-pitch-toolbar="shift-sticky-v3" className="pointer-events-none z-[100]" style={docked ? {
                position: "fixed", left: dockedPitchControls.left, width: dockedPitchControls.width,
                top: dockedPitchControls.top, height: 0,
              } : { position: "absolute", left: 0, right: 0, top: isPitchPoppedOut ? popOutToolbarTop : 0, height: 0 }}>
            <div className="relative h-0 w-full">
              <div className="pointer-events-auto absolute left-2 top-2 flex w-40 flex-col gap-1 md:left-3 md:top-3 md:gap-2">
                <button
                  type="button"
                  onClick={() => setIsZoomLocked((current) => !current)}
                  className={`flex h-9 items-center justify-center rounded-lg border px-2 text-xs font-bold shadow-sm md:h-10 md:px-3 ${
                    isZoomLocked
                      ? "border-red-300 bg-red-100 text-red-700"
                      : "border-green-300 bg-green-100 text-green-700"
                  }`}
                  title={
                    isZoomLocked
                      ? "Zoom and pan are locked"
                      : "Zoom and pan are unlocked"
                  }
                >
                  <span className="hidden">
                    {isZoomLocked ? "🔒" : "🔓"}
                  </span>
                  <span className="inline">
                    {isZoomLocked ? "🔒 Locked" : "🔓 Unlocked"}
                  </span>
                </button>

                <div
                  className="flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-2 shadow-sm md:h-10"
                  onWheel={(event) => event.stopPropagation()}
                >
                  <input
                    type="range"
                    aria-label="Pitch zoom"
                    title="Pitch zoom (25–800%)"
                    min={25}
                    max={800}
                    step={1}
                    value={Math.round(zoom * 100)}
                    disabled={isZoomLocked}
                    onChange={(event) => {
                      setZoomPercentDraft(null);
                      changeZoom(Number(event.target.value) / 100);
                    }}
                    className="min-w-0 flex-1 cursor-pointer accent-sky-600 disabled:cursor-not-allowed disabled:opacity-40"
                  />
                  <div className="flex items-center gap-0.5 text-xs font-bold text-slate-700">
                    <input
                      type="number"
                      aria-label="Exact pitch zoom percentage"
                      title="Enter a zoom percentage and press Enter"
                      min={25}
                      max={800}
                      step={1}
                      value={zoomPercentDraft ?? String(Math.round(zoom * 100))}
                      disabled={isZoomLocked}
                      onFocus={(event) => event.currentTarget.select()}
                      onChange={(event) => setZoomPercentDraft(event.target.value)}
                      onBlur={(event) => {
                        if (zoomPercentDraft !== null) commitZoomPercent(event.currentTarget.value);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          event.currentTarget.blur();
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          setZoomPercentDraft(null);
                        }
                      }}
                      className="w-12 rounded border border-slate-300 px-1 py-1 text-right tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none disabled:opacity-40"
                    />
                    <span>%</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 md:gap-2">
                <button
                  type="button"
                  disabled={isZoomLocked}
                  onClick={resetView}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-[10px] font-bold text-slate-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-40 md:h-10 md:px-3 md:text-xs"
                  title="Reset zoom and pan"
                >
                  Reset
                </button>

                <button
                  type="button"
                  onClick={fitPitchToScreen}
                  className={`h-9 rounded-lg border px-1 text-xs font-bold shadow-sm md:h-10 ${isFitView && zoomAreaCanvasWidth === null && zoom === 1 && pan.x === 0 && pan.y === 0 ? "border-sky-500 bg-sky-100 text-sky-800" : "border-slate-300 bg-white text-slate-700"}`}
                  title="Fit the entire pitch within the screen height"
                >
                  Fit
                </button>
                <button
                  type="button"
                  onClick={toggleZoomArea}
                  className={`h-9 rounded-lg border px-1 text-xs font-bold shadow-sm md:h-10 ${isZoomAreaMode ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                  title="Drag a rectangle to zoom into an area of the pitch"
                  aria-pressed={isZoomAreaMode}
                >
                  Zoom Area
                </button>
                <button
                  type="button"
                  onClick={togglePanMode}
                  className={`h-9 rounded-lg border px-1 text-xs font-bold shadow-sm md:h-10 ${isPanMode ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                  title="Drag the pitch without moving players or lines"
                  aria-pressed={isPanMode}
                >
                  Pan
                </button>
                </div>
              </div>

              {(isToolbarOnLeft || isPitchPoppedOut) && (
                <div className="pointer-events-auto absolute left-3 top-[212px] hidden md:block">
                  <div className="grid max-h-[calc(100vh-23rem)] grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-slate-300 bg-white/95 p-2 shadow-lg backdrop-blur" onWheel={event=>event.stopPropagation()} style={isPitchPoppedOut ? { maxHeight: Math.max(80, popOutSize.height - 280) } : dockedPitchControls.isDocked ? { maxHeight: `max(100px, calc(100dvh - ${dockedPitchControls.top + 228}px))` } : undefined}>
                    <button
                      type="button"
                      onClick={() => setShowToolbarSettings((current) => !current)}
                      className={`sticky top-0 z-10 col-span-2 flex h-10 items-center justify-center gap-2 rounded-lg text-[10px] font-semibold shadow-sm ${
                        showToolbarSettings
                          ? "bg-[#0d2140] text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      Settings
                    </button>

                    {tools.map((tool) => renderToolButton(tool))}{renderExtraTools()}
                    {renderLineOptionsButton("left")}

                    <label className="flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg border border-slate-300 bg-white text-[9px] font-semibold text-slate-700 md:h-14 md:w-14 md:text-[10px]">
                      <input
                        type="checkbox"
                        checked={isDashed}
                        onChange={(event) => setIsDashed(event.target.checked)}
                      />
                      Dashed
                    </label>

                    <label className="flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg border border-slate-300 bg-white text-[9px] font-semibold text-slate-700 md:h-14 md:w-14 md:text-[10px]">
                      <input
                        type="checkbox"
                        checked={isArrow}
                        onChange={(event) => setIsArrow(event.target.checked)}
                      />
                      Arrow
                    </label>
                  </div>
                </div>
              )}

              <div className="pointer-events-auto absolute right-2 top-2 flex flex-col items-end gap-2 md:right-3 md:top-3">
                <button
                  type="button"
                  onClick={clearPitch}
                  className="flex h-9 items-center justify-center gap-2 rounded-lg border border-red-300 bg-white px-3 text-xs font-bold text-red-700 shadow-sm hover:bg-red-50 md:h-10"
                  title="Clear pitch"
                >
                  <SmallTrashIcon />
                  <span className="hidden sm:inline">Clear</span>
                </button>

                {!isPitchPoppedOut && <button
                  type="button"
                  onClick={openPitchPopOut}
                  className="flex h-9 items-center justify-center rounded-lg border border-sky-300 bg-white px-3 text-xs font-bold text-sky-700 shadow-sm hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-40 md:h-10"
                  title="Pop out pitch and toolbar"
                >
                  Pop Out
                </button>}
              </div>
            </div>
          </div>
            );
            return docked && typeof document !== "undefined" ? createPortal(controls, document.body) : controls;
          })()}

          <div
            className={`flex w-full justify-center overflow-visible ${isPitchPoppedOut ? "min-h-0 items-center" : "min-h-[420px]"} ${
              isPitchPoppedOut || isToolbarOnLeft
                ? "pt-[180px] md:pt-0 md:pl-[12rem] md:pr-[6rem]"
                : "h-[calc(70vh+180px)] pt-[180px] md:h-auto md:pl-[12rem] md:pr-[6rem] md:pt-0"
            }`}
            style={isPitchPoppedOut ? { height: "100%", containerType: "size" } : undefined}
          >
            <div
              ref={pitchRef}
              onPointerDownCapture={handlePitchSelectionCapture}
              onPointerDown={handlePitchPointerDown}
              onPointerMove={handlePitchPointerMove}
              onPointerUp={handlePitchPointerUp}
              onPointerCancel={() => {
                groupDrag.current = null;
                setDraggingObjectId(null);
                setLineDragState(null);
                setActiveLinePoints([]);
                setStraightGuideAngle(null);
                setPanState(null);
              }}
              className={`relative aspect-[3/4] max-w-full touch-none overflow-hidden rounded-xl bg-white shadow-inner ${
                isPitchPoppedOut || isToolbarOnLeft
                  ? "h-auto w-full"
                  : "h-full max-h-full w-auto md:h-auto md:w-full"
              } ${
                isZoomAreaMode ? "cursor-crosshair" : (isPanMode || (!isZoomLocked && !panState) ? "cursor-grab" : "")
              } ${panState || lineDragState ? "cursor-grabbing" : ""}`}
              style={isPitchPoppedOut ? {
                // Container query height is the actual content box after the
                // header, border, padding and responsive toolbar reservation.
                width: "min(100%, 75cqh)",
                height: "auto",
                maxHeight: "100%",
                aspectRatio: "3 / 4",
                flexShrink: 0,
                transform: "none",
              } : isFitView || zoomAreaCanvasWidth !== null ? {
                // Constrain both dimensions, not the pitch's internal zoom.
                // This shows the full 3:4 canvas inside a typical browser viewport.
                width: zoomAreaCanvasWidth !== null ? `min(100%, ${zoomAreaCanvasWidth}px)` : "min(100%, calc((100vh - 230px) * 0.75))",
                height: "auto",
                maxHeight: zoomAreaCanvasWidth !== null ? "none" : "calc(100vh - 230px)",
                aspectRatio: "3 / 4",
                flexShrink: 0,
                transform: "none",
              } : { transform: "none" }}
            >
              {isPanMode && !isZoomAreaMode && (
                <div
                  data-preview-exclude="true"
                  className="absolute inset-0 z-[75] cursor-grab active:cursor-grabbing"
                  title="Drag to pan the activity without moving objects"
                />
              )}
              {isZoomAreaMode && (
                <div
                  data-preview-exclude="true"
                  className="absolute inset-0 z-[75] cursor-crosshair"
                  title="Click and drag to select a zoom area"
                />
              )}
              {isZoomAreaMode && zoomAreaRect && (
                <div
                  data-preview-exclude="true"
                  className="pointer-events-none absolute z-[80] border-2 border-sky-600 bg-sky-400/20"
                  style={{
                    left: Math.min(zoomAreaRect.startX, zoomAreaRect.endX),
                    top: Math.min(zoomAreaRect.startY, zoomAreaRect.endY),
                    width: Math.abs(zoomAreaRect.endX - zoomAreaRect.startX),
                    height: Math.abs(zoomAreaRect.endY - zoomAreaRect.startY),
                  }}
                />
              )}
              <div
                className="absolute inset-0"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) rotate(${pitchRotationDegrees}deg) scale(${zoom})`,
                  transformOrigin: "top left",
                }}
              >
                <CodedPitchBackground background={selectedPitchBackground} stripeCount={grassStripeCount} />
                {traceReference && showTraceReference && (
                  // Reference sits above the pitch but below all editable objects and lines.
                  // It is excluded from preview capture and never included in activity JSON.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img data-preview-exclude="true" src={traceReference.image} alt="Temporary image for tracing"
                    className="pointer-events-none absolute z-[5] h-full w-full select-none"
                    draggable={false}
                    style={{ objectFit: "fill", opacity: traceReference.opacity, transform: `translate(${traceReference.offsetX}%, ${traceReference.offsetY}%) scale(${traceReference.scale})`, transformOrigin: "center center" }}
                  />
                )}


                <svg
                  className="absolute inset-0 z-10 h-full w-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  {displayedLines.map((line) => renderLine(line))}
                  {!areaMode && !isPlayingAnimation && lines.filter((line) => selectedShapeIds.includes(line.id) && line.points.length >= 2).map((shape) => {
                    const a = shape.points[0], b = shape.points[1];
                    const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y);
                    const width = Math.abs(b.x-a.x), height = Math.abs(b.y-a.y);
                    if (shape.lineStyle !== "circle" && shape.lineStyle !== "rectangle") return <polyline key={`multi-${shape.id}`} data-preview-exclude="true" points={(shape.lineStyle === "dribble" ? getDribblePolylinePoints(shape.points) : shape.points).map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#facc15" strokeWidth="0.7" strokeDasharray="1.5 0.75" pointerEvents="none" />;
                    return shape.lineStyle === "circle"
                      ? <ellipse key={`multi-${shape.id}`} data-preview-exclude="true" cx={x+width/2} cy={y+height/2} rx={width/2} ry={height/2} fill="none" stroke="#facc15" strokeWidth="0.9" strokeDasharray="1.5 0.75" pointerEvents="none" />
                      : <rect key={`multi-${shape.id}`} data-preview-exclude="true" x={x} y={y} width={width} height={height} fill="none" stroke="#facc15" strokeWidth="0.9" strokeDasharray="1.5 0.75" pointerEvents="none" />;
                  })}

                  {!isPlayingAnimation && selectedLineId && (() => {
                    const selectedLine = lines.find((line) => line.id === selectedLineId);
                    if (!selectedLine || selectedLine.isLocked || selectedLine.points.length < 2) return null;
                    const endpointIndexes = [0, selectedLine.points.length - 1];

                    return endpointIndexes.map((endpointIndex) => {
                      const endpoint = selectedLine.points[endpointIndex];
                      return (
                        <circle
                          key={`${selectedLine.id}-handle-${endpointIndex}`}
                          cx={endpoint.x}
                          cy={endpoint.y}
                          r="1.35"
                          fill="#2563eb"
                          stroke="white"
                          strokeWidth="0.55"
                          pointerEvents="none"
                        />
                      );
                    });
                  })()}

                  {selectedTool === "line" &&
                    activeLinePoints.length > 1 &&
                    straightGuideAngle !== null && (
                      <text
                        x={activeLinePoints[1].x + 1.5}
                        y={activeLinePoints[1].y - 1.5}
                        fill="#0d2140"
                        fontSize="2.4"
                        fontWeight="700"
                        paintOrder="stroke"
                        stroke="white"
                        strokeWidth="0.7"
                      >
                        {straightGuideAngle}°
                      </text>
                    )}

                  {activeLinePoints.length > 1 &&
                    renderLine(
                      {
                        id: "preview",
                        points: activeLinePoints,
                        dashed: selectedTool === "dribble" ? false : isDashed,
                        arrow: selectedTool === "dribble" ? true : isArrow,
                        color: lineColor,
                        lineWidth,
                        lineStyle:
                          selectedTool === "dribble" ? "dribble" : "standard",
                      },
                      true,
                    )}
                </svg>
                {!isPlayingAnimation && selectedLineId && (() => {
                  const shape = lines.find(line => line.id === selectedLineId);
                  if (selectedObjectIds.length + selectedShapeIds.length >= 2 || !shape || shape.points.length < 2) return null;
                  const isShape = shape.lineStyle === "rectangle" || shape.lineStyle === "circle";
                  const x = clamp(Math.min(...shape.points.map(p=>p.x)), 2, 72);
                  const y = Math.min(...shape.points.map(p=>p.y));
                  const updateLine = (patch: Partial<PitchLine>) => { saveHistorySnapshot(); setLines(prev=>prev.map(l=>l.id===shape.id?{...l,...patch}:l)); };
                  return <div data-preview-exclude="true" className="absolute z-50 flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
                    style={{left:`${x}%`,top:`${y < 12 ? Math.min(95,y+5) : y-4}%`,transform:`translateY(${y < 12 ? "0%" : "-100%"}) scale(${1/Math.max(zoom,0.01)})`,transformOrigin:y < 12 ? "left top" : "left bottom"}}
                    onPointerDown={event=>event.stopPropagation()}>
                    {isShape && <button type="button" className="rounded p-1 text-sky-700 hover:bg-sky-100" title="Fill shape" aria-label="Fill shape"
                      onClick={event=>{event.stopPropagation();setShowSelectedLineProperties(false);setShowShapeFillPicker(v=>!v);}}>◉</button>}
                    <button type="button" title="Line properties" aria-label="Line properties" aria-expanded={showSelectedLineProperties} className="rounded px-2 text-sky-700 hover:bg-sky-100" onClick={()=>{setShowShapeFillPicker(false);setShowSelectedLineProperties(v=>!v);}}>☷</button>
                    <button type="button" title={shape.isLocked ? "Unlock" : "Lock"} aria-label={shape.isLocked ? "Unlock" : "Lock"} aria-pressed={!!shape.isLocked} className="rounded p-1 hover:bg-sky-100" onClick={()=>{setLineDragState(null);updateLine({isLocked:!shape.isLocked});}}>{shape.isLocked ? "🔒" : "🔓"}</button>
                    {showSelectedLineProperties && <div className={`absolute left-0 z-[60] w-56 rounded-lg border border-slate-300 bg-white p-3 text-xs shadow-xl ${y>65 ? "bottom-full mb-2" : "top-full mt-2"}`} onPointerDown={e=>e.stopPropagation()}>
                      <div className="mb-2 font-bold">Line color</div>
                      <div className="flex flex-wrap gap-2">{presetColors.map(c=><button key={c.value} type="button" title={c.label} aria-label={c.label} className="h-6 w-6 rounded-full border border-slate-400" style={{backgroundColor:c.value}} onClick={()=>updateLine({color:c.value})}/>)}</div>
                      <input type="color" aria-label="Custom line color" className="mt-2 h-8 w-full" value={shape.color} onChange={e=>updateLine({color:e.target.value})}/>
                      <label className="mt-2 flex items-center gap-2">Thickness <input type="range" min={1} max={12} step={1} value={shape.lineWidth} className="min-w-0 flex-1" onChange={e=>updateLine({lineWidth:Number(e.target.value)})}/><span>{shape.lineWidth}</span></label>
                      <div className="mt-3 flex items-center justify-between gap-2"><label>Style <select className="rounded border p-1" value={shape.dashed?"dashed":"solid"} onChange={e=>updateLine({dashed:e.target.value==="dashed"})}><option value="solid">Solid</option><option value="dashed">Dashed</option></select></label>{!isShape && <label className="flex items-center gap-1"><input type="checkbox" checked={shape.arrow} onChange={e=>updateLine({arrow:e.target.checked})}/>Arrow</label>}</div>
                    </div>}
                    <button type="button" className="rounded px-2 text-lg font-bold text-sky-700 hover:bg-sky-100" title="Duplicate" aria-label="Duplicate"
                      onClick={event=>{event.stopPropagation();saveHistorySnapshot();const copy={...shape,id:makeId(),points:shape.points.map(p=>({x:clamp(p.x+3,0,100),y:clamp(p.y+3,0,100)}))};appendNewPitchElements([], [copy]);}}>+</button>
                    <button type="button" className="rounded p-1 text-red-600 hover:bg-red-100" title="Delete" aria-label="Delete"
                      onClick={event=>{event.stopPropagation();saveHistorySnapshot();setLines(prev=>prev.filter(l=>l.id!==shape.id));setSelectedLineId(null);setSelectedShapeIds([]);setShowShapeFillPicker(false);}}><SmallTrashIcon/></button>
                    {showShapeFillPicker && <div className={`absolute left-0 z-[60] w-52 rounded-lg border border-slate-300 bg-white p-3 shadow-xl ${y>65 ? "bottom-full mb-2" : "top-full mt-2"}`} onPointerDown={e=>e.stopPropagation()}>
                      <div className="mb-2 text-xs font-bold text-slate-700">Shape fill</div>
                      <div className="mb-2 grid grid-cols-3 gap-1" role="group" aria-label="Shape fill style">
                        {(["None", "Solid", "Striped"] as const).map(style => {
                          const active = style === "None" ? !shape.fillColor : !!shape.fillColor && (style === "Striped") === !!shape.stripedFill;
                          return <button key={style} type="button" aria-pressed={active} className={`rounded border px-1 py-1 text-xs ${active ? "border-sky-600 bg-sky-100 text-sky-800" : "border-slate-300"}`} onClick={e=>{e.stopPropagation();saveHistorySnapshot();setLines(prev=>prev.map(l=>l.id===shape.id?{...l,fillColor:style==="None"?null:l.fillColor || "#2563eb",stripedFill:style==="Striped"}:l));}}>{style}</button>;
                        })}
                      </div>
                      <div className="flex flex-wrap gap-2">{presetColors.map(color=><button key={color.value} type="button" title={color.label} className="h-7 w-7 rounded-full border border-slate-400" style={{backgroundColor:color.value}} onClick={e=>{e.stopPropagation();saveHistorySnapshot();setLines(prev=>prev.map(l=>l.id===shape.id?{...l,fillColor:color.value}:l));}}/>)}</div>
                      <input type="color" aria-label="Custom shape fill color" className="mt-2 h-9 w-full" value={shape.fillColor || "#2563eb"} onPointerDown={()=>saveHistorySnapshot()} onChange={e=>setLines(prev=>prev.map(l=>l.id===shape.id?{...l,fillColor:e.target.value}:l))}/>
                    </div>}
                  </div>;
                })()}

                {displayedObjects.map((object) => renderObject(object))}
                {areaMode && !isPlayingAnimation && <>
                  <div data-preview-exclude="true" data-area-selection-overlay="true" className="absolute inset-0 z-[76] cursor-crosshair touch-none" onPointerDown={areaDown} onPointerMove={areaMove} onPointerUp={areaUp} onPointerCancel={()=>{areaGesture.current=null;}} onClick={e=>e.stopPropagation()}/>
                  {areaBox && (()=>{const b=areaBounds(areaBox);return <div data-preview-exclude="true" className="pointer-events-none absolute z-[77] border-2 border-dashed border-sky-500 bg-sky-400/15" style={{left:`${b.left}%`,top:`${b.top}%`,width:`${b.right-b.left}%`,height:`${b.bottom-b.top}%`}}/>;})()}
                </>}
                {!isPlayingAnimation && renderMultiSelectionControls()}
                {!areaMode && !isPlayingAnimation && renderSelectedObjectDuplicateControl()}
                {!areaMode && !isPlayingAnimation && renderSelectedObjectPitchControls()}
              </div>
            </div>
          </div>
        </div>
      </section>

      {isPitchPoppedOut && typeof document !== "undefined" && createPortal(
        <button type="button" aria-label="Resize pop-out window" title="Drag to resize width and height; use arrow keys for precise adjustment"
          className="fixed z-[245] flex h-5 w-5 cursor-nwse-resize touch-none items-center justify-center rounded-tl bg-slate-200 text-slate-600 hover:bg-slate-300"
          style={{left:popOutPosition.left+popOutSize.width-20, top:popOutPosition.top+popOutSize.height-20}}
          onPointerDown={event=>{if(event.button!==0)return; event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); setPopOutResizeState({startClientX:event.clientX,startClientY:event.clientY,startWidth:popOutSize.width,startHeight:popOutSize.height});}}
          onKeyDown={event=>{const deltas:Record<string,[number,number]>={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}; const delta=deltas[event.key]; if(!delta)return; event.preventDefault(); applyPopOutLayout({...popOutLayoutRef.current,width:popOutSize.width+delta[0],height:popOutSize.height+delta[1]});}}>
          <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true"><path d="M4 14L14 4M9 14L14 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
        </button>, document.body)}

      {showFrameManager && (
        <div className="fixed inset-0 z-[170] bg-slate-900/30">
          <button
            type="button"
            aria-label="Close Frame Manager"
            onClick={closeFrameManager}
            className="absolute inset-0"
          />

          <div
            ref={frameManagerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="frame-manager-title"
            className="fixed z-10 flex h-[min(760px,calc(100vh-3rem))] w-[min(1000px,calc(100vw-3rem))] min-h-[420px] min-w-0 sm:min-w-[340px] max-h-[calc(100vh-1.5rem)] max-w-[calc(100vw-1.5rem)] resize flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl"
            style={{
              left: `${frameManagerPosition.left}px`,
              top: `${frameManagerPosition.top}px`,
            }}
          >
            <div
              onPointerDown={startDraggingFrameManager}
              className={`flex cursor-move touch-none select-none items-center justify-between border-b border-slate-200 px-5 py-4 ${
                frameManagerDragState ? "bg-slate-100" : "bg-white"
              }`}
              title="Drag to move the Frame Manager"
            >
              <div>
                <h2
                  id="frame-manager-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Frame Manager
                </h2>
                <p className="text-sm text-slate-500">
                  Select a thumbnail to display that frame on the pitch behind
                  this window. Drag the header to move; drag the lower-right
                  edge to resize.
                </p>
              </div>
              <button
                type="button"
                onClick={closeFrameManager}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-lg font-bold text-slate-600 hover:bg-slate-50"
                title="Close"
              >
                ×
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {frames.map((frame, index) => {
                  const isActive = frame.id === activeFrameId;
                  const thumbnailObjects = isActive ? objects : frame.objects;
                  const thumbnailLines = isActive ? lines : frame.lines;

                  return (
                    <div
                      key={frame.id}
                      className={`rounded-xl border p-3 ${
                        isActive
                          ? "border-[#0d2140] bg-blue-50 ring-2 ring-[#0d2140]/20"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => switchFrame(frame.id)}
                        disabled={isPlayingAnimation}
                        className="block w-full text-left"
                      >
                        <div className="relative mx-auto aspect-[3/4] w-full max-w-[180px] overflow-hidden rounded-lg border border-slate-300 bg-white shadow-inner">
                          <CodedPitchBackground
                            background={selectedPitchBackground}
                            stripeCount={grassStripeCount}
                          />
                          <svg
                            className="absolute inset-0 z-10 h-full w-full"
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                          >
                            {thumbnailLines.map((line) => renderLine(line))}
                          </svg>
                          {thumbnailObjects.map((object) => (
                            <span
                              key={object.id}
                              className="absolute z-20 block rounded-full border border-white bg-[#0d2140] shadow"
                              style={{
                                left: `${object.x}%`,
                                top: `${object.y}%`,
                                width: "7px",
                                height: "7px",
                                transform: "translate(-50%, -50%)",
                              }}
                            />
                          ))}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">
                            {frame.name}
                          </span>
                          {isActive && (
                            <span className="rounded-full bg-[#0d2140] px-2 py-0.5 text-[10px] font-bold text-white">
                              Active
                            </span>
                          )}
                        </div>
                      </button>

                      <label className="mt-3 block text-xs font-semibold text-slate-600">
                        Duration (ms)
                      </label>
                      <input
                        type="number"
                        min="250"
                        max="10000"
                        step="250"
                        value={frame.durationMs}
                        onChange={(event) =>
                          updateFrameDuration(
                            frame.id,
                            Number(event.target.value),
                          )
                        }
                        disabled={isPlayingAnimation}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => renameFrame(frame.id)}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateFrame(frame.id)}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFrame(frame.id, -1)}
                          disabled={index === 0}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-35"
                        >
                          Move Left
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFrame(frame.id, 1)}
                          disabled={index === frames.length - 1}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-35"
                        >
                          Move Right
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteFrame(frame.id)}
                          disabled={frames.length === 1}
                          className="col-span-2 rounded-lg border border-red-300 bg-white px-2 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-35"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={addFrame}
                  disabled={isPlayingAnimation}
                  className="rounded-lg border border-[#0d2140] bg-white px-4 py-2 text-sm font-bold text-[#0d2140] hover:bg-slate-50"
                >
                  + New Frame
                </button>
                <button
                  type="button"
                  onClick={toggleAnimationPlayback}
                  className={`rounded-lg px-4 py-2 text-sm font-bold text-white ${
                    isPlayingAnimation ? "bg-red-600" : "bg-emerald-600"
                  }`}
                >
                  {isPlayingAnimation ? "Stop Animation" : "Play Animation"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showUnsavedChangesPrompt && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/50 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unsaved-activity-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2
              id="unsaved-activity-title"
              className="text-xl font-bold text-slate-900"
            >
              Save this activity?
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              You have changes that have not been saved. Save the activity
              before leaving this page?
            </p>

            <div className="mt-6 grid gap-3">
              <button
                type="button"
                onClick={saveBeforeLeaving}
                className="rounded-lg bg-[#0d2140] px-4 py-3 font-bold text-white hover:bg-[#142f57]"
              >
                Save Activity
              </button>

              <button
                type="button"
                onClick={leaveWithoutSaving}
                className="rounded-lg border border-red-300 bg-white px-4 py-3 font-bold text-red-700 hover:bg-red-50"
              >
                Leave Without Saving
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowUnsavedChangesPrompt(false);
                  setPendingNavigationUrl(null);
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-3 font-bold text-slate-700 hover:bg-slate-50"
              >
                Keep Editing
              </button>
            </div>
          </div>
        </div>
      )}

      {showMetadataCloseWarning && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center bg-slate-900/55 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="metadata-close-warning-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2
              id="metadata-close-warning-title"
              className="text-xl font-bold text-slate-900"
            >
              Close without updating?
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              You changed the activity metadata, but those changes have not been
              saved. Closing now will leave the saved activity unchanged.
            </p>

            <div className="mt-6 grid gap-3">
              <button
                type="button"
                onClick={() => setShowMetadataCloseWarning(false)}
                className="rounded-lg bg-[#0d2140] px-4 py-3 font-bold text-white hover:bg-[#142f57]"
              >
                Keep Editing
              </button>

              <button
                type="button"
                onClick={closeSavePanelWithoutUpdating}
                className="rounded-lg border border-red-300 bg-white px-4 py-3 font-bold text-red-700 hover:bg-red-50"
              >
                Close Without Updating
              </button>
            </div>
          </div>
        </div>
      )}

      {isSavePanelOpen && (
        <div className="fixed inset-0 z-[100]">
          <button
            type="button"
            aria-label="Close save panel"
            onClick={closeSavePanel}
            className="absolute inset-0 bg-slate-900/40"
          />

          <aside className="absolute right-0 top-0 h-full w-full max-w-xl overflow-y-auto bg-slate-50 shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Save Activity
                </h2>
                <p className="text-sm text-slate-500">
                  Add metadata before saving this created activity.
                </p>
              </div>

              <button
                type="button"
                onClick={closeSavePanel}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-lg font-bold text-slate-600 hover:bg-slate-50"
                title="Close"
              >
                ×
              </button>
            </div>

            <div className="p-5">
              <ActivityMetadataForm
                mode="create"
                creatorState={creatorState}
                initialActivity={initialActivity}
                initialMetadata={draftActivity}
                getPreviewDataUrl={getCreatorPreviewDataUrl}
                onSaved={handleActivitySaved}
                onDirtyChange={setIsMetadataFormDirty}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
