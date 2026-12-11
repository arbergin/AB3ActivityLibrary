"use client";
import ViewportActivityPreview, { useActivityViewportHeight, fittedImageClass, fittedPdfClass, fitPdfUrl, previewTransform } from "@/components/ViewportActivityPreview";
import ShapeStripePattern from "@/components/ShapeStripePattern";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ActivityShareButton from "@/components/ActivityShareButton";
import ActivityDownloadButton from "@/components/ActivityDownloadButton";
import AddToSessionButton from "@/components/AddToSessionButton";
import AppHeader from "@/components/AppHeader";
import ProtectedPage from "@/components/ProtectedPage";
import {
  deleteStoredActivity,
  getStoredActivityById,
} from "@/lib/activityStorage";
import { mockActivities } from "@/lib/mockActivities";
import { recordRecentActivityOpen } from "@/lib/recentActivityViews";
import { supabase } from "@/lib/supabaseClient";
import {
  deleteSupabaseActivity,
  duplicateSupabaseActivity,
  getSupabaseActivityById,
  updateSupabaseActivityPreviewMetadata,
  updateSupabaseActivityDetails,
} from "@/lib/supabaseActivities";
import type { Activity, ActivityCreatorFrame } from "@/types/activity";
import { getActivityCreatorFrames } from "@/lib/activityCreatorFrames";
import { canManageActivity } from "@/lib/activityPermissions";
import ActivityDetailsEditor from "@/components/ActivityDetailsEditor";
import ActivityDetailsMarkdown from "@/components/ActivityDetailsMarkdown";
import {
  getCurrentUserProfile,
  getUserDisplayName,
  type UserProfile,
} from "@/lib/userProfile";
import InlineActivityMetadataFields, {
  activityToInlineMetadataDraft,
  isValidInlineMetadataDraft,
  type InlineMetadataDraft,
} from "@/components/InlineActivityMetadataFields";

type ActivityViewClientProps = {
  activityId: string;
};

function formatActivityVisibility(value?: Activity["visibility"]) {
  if (value === "club") return "My Club";
  if (value === "everyone") return "Everyone";
  return "Private";
}

function formatDate(dateValue?: string) {
  if (!dateValue) {
    return "—";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}


type CreatorStateRecord = Record<string, unknown>;

type PreviewObject = {
  id: string;
  type: string;
  x: number;
  y: number;
  label?: string;
  playerName?: string;
  rotation: number;
  fillColor?: string;
  textColor?: string;
  size?: number;
  nameFontSize?: number;
  playerShape?: "circle" | "triangle" | "square" | "diamond";
  playerDisplayModeOverride?: "number" | "name" | "both" | "none";
  textContent?: string;
  fontSize?: number;
};

type PreviewLine = {
  id: string;
  points: { x: number; y: number }[];
  dashed: boolean;
  arrow: boolean;
  color: string;
  lineWidth: number;
  lineStyle: "standard" | "dribble" | "rectangle" | "circle";
  fillColor?: string | null;
  stripedFill?: boolean;
};

const PREVIEW_ASSETS = {
  ball: "/activity-assets/soccer_ball.png",
  mannequin: "/activity-assets/mannequin.png",
  miniGoal: "/activity-assets/mini_goal.png",
  fullGoal: "/activity-assets/full_goal.png",
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function isRecord(value: unknown): value is CreatorStateRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isColorObject(
  value: unknown
): value is { red: number; green: number; blue: number; opacity?: number } {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.red === "number" &&
    typeof value.green === "number" &&
    typeof value.blue === "number"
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

function normalizePreviewCoordinate(value: unknown) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0;
  }

  // iOS v2 stores 0...1. Older web creator states store 0...100.
  if (Math.abs(value) <= 1) {
    return clamp(value * 100, 0, 100);
  }

  return clamp(value, 0, 100);
}

function getStringValue(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function getNumberValue(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function getCreatorStatePitch(activity: Activity) {
  const creatorState = activity.creatorState;

  if (!isRecord(creatorState)) {
    return {
      background: "pitchGreen",
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDegrees: 0,
    };
  }

  const creatorStateRecord: CreatorStateRecord = creatorState;
  const pitch: CreatorStateRecord | undefined = isRecord(creatorStateRecord.pitch)
    ? creatorStateRecord.pitch
    : undefined;

  const background =
    getStringValue(pitch?.background) ||
    getStringValue(creatorStateRecord.selectedPitchBackground) ||
    "pitchGreen";

  return {
    background:
      background === "pitchWhite" ||
      background === "pitchGreenTilted" ||
      background === "pitchWhiteTilted" ||
      background === "greenBlank" ||
      background === "whiteBlank"
        ? background
        : "pitchGreen",
    zoom: getNumberValue(pitch?.zoom, 1),
    offsetX: getNumberValue(pitch?.offsetX, 0),
    offsetY: getNumberValue(pitch?.offsetY, 0),
    rotationDegrees: getNumberValue(pitch?.rotationDegrees, 0),
  };
}

function getCreatorStateSettings(activity: Activity) {
  const creatorState = activity.creatorState;

  if (!isRecord(creatorState)) {
    return {
      team1Color: "#2563eb",
      team2Color: "#dc2626",
      coneColor: "#f97316",
      playerTextColor: "#ffffff",
      playerDisplayMode: "number",
    };
  }

  const creatorStateRecord: CreatorStateRecord = creatorState;
  const settings: CreatorStateRecord = isRecord(creatorStateRecord.settings)
    ? creatorStateRecord.settings
    : {};

  return {
    team1Color:
      colorToCss(settings.team1DefaultColor, "") ||
      colorToCss(settings.team1Color, "#2563eb"),
    team2Color:
      colorToCss(settings.team2DefaultColor, "") ||
      colorToCss(settings.team2Color, "#dc2626"),
    coneColor:
      colorToCss(settings.coneDefaultColor, "") ||
      colorToCss(settings.coneColor, "#f97316"),
    playerTextColor: colorToCss(settings.playerTextDefaultColor, "#ffffff"),
    playerDisplayMode:
      getStringValue(settings.playerDisplayMode) === "both"
        ? "both"
        : getStringValue(settings.playerDisplayMode) === "name"
          ? "name"
          : getStringValue(settings.playerDisplayMode) === "none"
            ? "none"
            : "number",
  };
}

function getCreatorStateObjects(activity: Activity): PreviewObject[] {
  const creatorState = activity.creatorState;

  if (!isRecord(creatorState)) {
    return [];
  }

  const creatorStateRecord: CreatorStateRecord = creatorState;
  const rawObjects = Array.isArray(creatorStateRecord.objects)
    ? creatorStateRecord.objects
    : [];

  return rawObjects
    .map<PreviewObject | undefined>((rawObject) => {
      if (!isRecord(rawObject)) {
        return undefined;
      }

      const type = getStringValue(rawObject.type);

      if (
        type !== "team1" &&
        type !== "team2" &&
        type !== "cone" &&
        type !== "ball" &&
        type !== "mannequin" &&
        type !== "miniGoal" &&
        type !== "fullGoal" &&
        type !== "textBox"
      ) {
        return undefined;
      }

      const playerShape = getStringValue(rawObject.playerShape);

      return {
        id: getStringValue(rawObject.id, `object-${rawObjects.indexOf(rawObject)}`),
        type,
        x: normalizePreviewCoordinate(rawObject.x),
        y: normalizePreviewCoordinate(rawObject.y),
        label:
          getStringValue(rawObject.label) || getStringValue(rawObject.number),
        playerName:
          getStringValue(rawObject.playerName) || getStringValue(rawObject.name),
        rotation: getNumberValue(
          rawObject.rotation,
          getNumberValue(rawObject.rotationDegrees, 0)
        ),
        fillColor: colorToCss(rawObject.fillColor, ""),
        textColor: colorToCss(rawObject.textColor, ""),
        size:
          typeof rawObject.size === "number" && Number.isFinite(rawObject.size)
            ? rawObject.size
            : undefined,
        nameFontSize:
          typeof rawObject.nameFontSize === "number" &&
          Number.isFinite(rawObject.nameFontSize)
            ? rawObject.nameFontSize
            : undefined,
        playerShape:
          playerShape === "triangle" ||
          playerShape === "square" ||
          playerShape === "diamond"
            ? playerShape
            : "circle",
        playerDisplayModeOverride:
          getStringValue(rawObject.playerDisplayModeOverride) === "name" ||
          getStringValue(rawObject.playerDisplayModeOverride) === "both" ||
          getStringValue(rawObject.playerDisplayModeOverride) === "none" ||
          getStringValue(rawObject.playerDisplayModeOverride) === "number"
            ? (getStringValue(rawObject.playerDisplayModeOverride) as
                | "number"
                | "name"
                | "both"
                | "none")
            : undefined,
        textContent: getStringValue(rawObject.textContent, "Text"),
        fontSize:
          typeof rawObject.fontSize === "number" &&
          Number.isFinite(rawObject.fontSize)
            ? rawObject.fontSize
            : undefined,
      };
    })
    .filter((object): object is PreviewObject => Boolean(object));
}

function getCreatorStateLines(activity: Activity): PreviewLine[] {
  const creatorState = activity.creatorState;

  if (!isRecord(creatorState)) {
    return [];
  }

  const creatorStateRecord: CreatorStateRecord = creatorState;
  const rawLines = Array.isArray(creatorStateRecord.lines)
    ? creatorStateRecord.lines
    : [];

  return rawLines
    .map<PreviewLine | undefined>((rawLine) => {
      if (!isRecord(rawLine) || !Array.isArray(rawLine.points)) {
        return undefined;
      }

      const points = rawLine.points
        .map((rawPoint) => {
          if (!isRecord(rawPoint)) {
            return undefined;
          }

          return {
            x: normalizePreviewCoordinate(rawPoint.x),
            y: normalizePreviewCoordinate(rawPoint.y),
          };
        })
        .filter((point): point is { x: number; y: number } => Boolean(point));

      if (points.length < 2) {
        return undefined;
      }

      return {
        id: getStringValue(rawLine.id, `line-${rawLines.indexOf(rawLine)}`),
        points,
        dashed: Boolean(rawLine.dashed ?? rawLine.isDashed),
        arrow: Boolean(rawLine.arrow ?? rawLine.isArrow ?? (rawLine.lineStyle === "dribble")),
        color: colorToCss(rawLine.color, "#111827"),
        lineWidth: getNumberValue(rawLine.lineWidth, 4),
        lineStyle: rawLine.lineStyle === "dribble" || rawLine.lineStyle === "rectangle" || rawLine.lineStyle === "circle" ? rawLine.lineStyle : "standard",
        fillColor: rawLine.fillColor == null ? null : colorToCss(rawLine.fillColor, "#2563eb"),
        stripedFill: rawLine.stripedFill === true,
      };
    })
    .filter((line): line is PreviewLine => Boolean(line));
}

function CodedPitchBackground({
  background,
}: {
  background: string;
}) {
  const isTilted = background === "pitchGreenTilted" || background === "pitchWhiteTilted";
  const isGreen = background === "pitchGreen" || background === "pitchGreenTilted" || background === "greenBlank";
  const isBlank = background === "greenBlank" || background === "whiteBlank";
  const lineColor = isGreen ? "#ffffff" : "#111827";

  if (background === "greenBlank") {
    return <img src="/activity-assets/green_blank_ios.png" alt="" draggable={false} className="absolute inset-0 block h-full w-full select-none object-cover" />;
  }

  return (
    <svg
      viewBox="0 0 100 133.333333"
      aria-label="Soccer pitch"
      className="absolute inset-0 block h-full w-full select-none"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="ab3-view-green-pitch-gradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#168807" />
          <stop offset="50%" stopColor="#27c20d" />
          <stop offset="100%" stopColor="#147506" />
        </linearGradient>

        <linearGradient id="ab3-view-white-pitch-gradient" x1="0" y1="0" x2="0" y2="1">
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
            ? "url(#ab3-view-green-pitch-gradient)"
            : "url(#ab3-view-white-pitch-gradient)"
        }
      />

      {isGreen &&
        Array.from({ length: 14 }).map((_, index) => (
          <rect
            key={index}
            x="0"
            y={(index * 133.333333) / 14}
            width="100"
            height={133.333333 / 14}
            fill={index % 2 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"}
          />
        ))}

      {!isBlank && isTilted && (
        <g fill="none" stroke={lineColor} strokeWidth="0.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 7 L82 7 L94 127.333333 L6 127.333333 Z M12 66.666667 H88 M28 7 L72 7 L73.5 23.5 L26.5 23.5 Z M39 7 L61 7 L61.5 14.333333 L38.5 14.333333 Z M24 108 L76 108 L78 127.333333 L22 127.333333 Z M36 120 L64 120 L64.5 127.333333 L35.5 127.333333 Z M43.5 23.5 C45.8 28.1 54.2 28.1 56.5 23.5 M41.5 108 C44 104 56 104 58.5 108" />
          <ellipse cx="50" cy="66.666667" rx="9.5" ry="7.2" />
        </g>
      )}
      {!isBlank && !isTilted && (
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
      )}

      {!isBlank && (
        <g fill={lineColor}>
          <circle cx="50" cy="66.666667" r="0.65" />
          <circle cx="50" cy="18.666667" r="0.65" />
          <circle cx="50" cy="114.666667" r="0.65" />
        </g>
      )}
    </svg>
  );
}

function getDribblePolylinePoints(points: { x: number; y: number }[]) {
  if (points.length < 2) return points;

  const wavelength = 4.2;
  const amplitude = 1.15;
  const sampleStep = 0.45;
  const output: { x: number; y: number }[] = [];
  let travelled = 0;

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) continue;

    const normalX = -dy / length;
    const normalY = dx / length;
    const steps = Math.max(1, Math.ceil(length / sampleStep));

    for (let step = 0; step <= steps; step += 1) {
      if (index > 0 && step === 0) continue;
      const t = step / steps;
      const distance = travelled + length * t;
      const offset = Math.sin((distance / wavelength) * Math.PI * 2) * amplitude;
      output.push({
        x: start.x + dx * t + normalX * offset,
        y: start.y + dy * t + normalY * offset,
      });
    }

    travelled += length;
  }

  return output;
}

function renderPreviewLine(line: PreviewLine, editorGeometry = false) {
  const renderedPoints = line.lineStyle === "dribble" ? getDribblePolylinePoints(line.points) : line.points;
  const points = renderedPoints.map((point) => `${point.x},${point.y}`).join(" ");

  const end = renderedPoints[renderedPoints.length - 1];
  const directionStart =
    line.lineStyle === "dribble"
      ? line.points[0]
      : renderedPoints[renderedPoints.length - 2] ??
        line.points[line.points.length - 2];
  const underlyingEnd = line.points[line.points.length - 1];
  const angle = Math.atan2(
    underlyingEnd.y - directionStart.y,
    underlyingEnd.x - directionStart.x
  );
  const arrowExtension = line.lineStyle === "dribble" ? (editorGeometry ? 1.2 : 3.0) : 0;
  const arrowTip = {
    x: end.x + arrowExtension * Math.cos(angle),
    y: end.y + arrowExtension * Math.sin(angle),
  };
  const arrowLength = editorGeometry ? 2.5 : clamp(1.1 + line.lineWidth * 0.18, 1.3, 2.1);
  const arrowAngle = Math.PI / 6;

  const arrowPoint1 = {
    x: arrowTip.x - arrowLength * Math.cos(angle - arrowAngle),
    y: arrowTip.y - arrowLength * Math.sin(angle - arrowAngle),
  };

  const arrowPoint2 = {
    x: arrowTip.x - arrowLength * Math.cos(angle + arrowAngle),
    y: arrowTip.y - arrowLength * Math.sin(angle + arrowAngle),
  };

  const strokeWidth = Math.max(0.14, line.lineWidth * 0.1375);
  const dashLength = Math.max(1.2, strokeWidth * 3.25);
  const dashGap = Math.max(1, strokeWidth * 2.5);

  if (line.lineStyle === "rectangle" || line.lineStyle === "circle") {
    const a = line.points[0], b = line.points[line.points.length - 1];
    const x = Math.min(a.x,b.x), y = Math.min(a.y,b.y);
    const width = Math.abs(a.x-b.x), height = Math.abs(a.y-b.y);
    const common = { stroke: line.color, strokeWidth, strokeDasharray: line.dashed ? `${dashLength} ${dashGap}` : undefined };
    const shape = (fill: string) => line.lineStyle === "rectangle"
      ? <rect x={x} y={y} width={width} height={height} {...common} fill={fill} />
      : <ellipse cx={x+width/2} cy={y+height/2} rx={width/2} ry={height/2} {...common} fill={fill} />;
    return <g key={line.id}>{line.stripedFill && line.fillColor ? <ShapeStripePattern color={line.fillColor}>{shape}</ShapeStripePattern> : shape(line.fillColor || "none")}</g>;
  }
  return (
    <g key={line.id}>
      <polyline
        points={points}
        fill="none"
        stroke={line.color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={line.dashed ? `${dashLength} ${dashGap}` : undefined}
      />

      {(line.arrow) && (
        <>
          {line.lineStyle === "dribble" && (
            <line
              x1={end.x}
              y1={end.y}
              x2={arrowTip.x}
              y2={arrowTip.y}
              stroke={line.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )}
          <polyline
            points={`${arrowPoint1.x},${arrowPoint1.y} ${arrowTip.x},${arrowTip.y} ${arrowPoint2.x},${arrowPoint2.y}`}
            fill="none"
            stroke={line.color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </g>
  );
}

export function CreatorStateActivityPreview({ activity, compact = false, fit = false }: { activity: Activity; compact?: boolean; fit?: boolean }) {
  const frames = useMemo(
    () => getActivityCreatorFrames(activity.creatorState),
    [activity.creatorState]
  );
  const creatorStateRecord = activity.creatorState as
    | Record<string, unknown>
    | undefined;
  const initialFrameIndex = Math.max(
    0,
    frames.findIndex((frame) =>
      creatorStateRecord?.schemaVersion === 3 &&
      typeof creatorStateRecord.activeFrameId === "string"
        ? frame.id === creatorStateRecord.activeFrameId
        : false
    )
  );
  const [activeFrameIndex, setActiveFrameIndex] = useState(initialFrameIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const activeFrame: ActivityCreatorFrame | undefined =
    frames[activeFrameIndex] ?? frames[0];

  useEffect(() => {
    setActiveFrameIndex(initialFrameIndex);
    setIsPlaying(false);
  }, [activity.id, initialFrameIndex]);

  useEffect(() => {
    if (!isPlaying || frames.length <= 1) {
      return;
    }

    if (activeFrameIndex >= frames.length - 1) {
      setIsPlaying(false);
      return;
    }

    const durationMs = Math.max(100, activeFrame?.durationMs ?? 1500);
    const timer = window.setTimeout(() => {
      setActiveFrameIndex((currentIndex) =>
        Math.min(currentIndex + 1, frames.length - 1)
      );
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [activeFrame?.durationMs, activeFrameIndex, frames.length, isPlaying]);

  const frameActivity = useMemo<Activity>(() => {
    if (!activeFrame || !activity.creatorState) {
      return activity;
    }

    return {
      ...activity,
      creatorState: {
        ...activity.creatorState,
        objects: activeFrame.objects,
        lines: activeFrame.lines,
      },
    };
  }, [activeFrame, activity]);

  const pitch = getCreatorStatePitch(frameActivity);
  const settings = getCreatorStateSettings(frameActivity);
  const objects = getCreatorStateObjects(frameActivity);
  const lines = getCreatorStateLines(frameActivity);

  // Canonical editor object sizes are expressed per 1000 pitch-width pixels.
  // Container units keep compact previews proportional at every viewport width.
  const savedPitch = isRecord(creatorStateRecord?.pitch) ? creatorStateRecord.pitch : undefined;
  const sourceWidth = Math.max(1, getNumberValue(savedPitch?.viewportWidth, 1000));
  const sourceHeight = Math.max(1, getNumberValue(savedPitch?.viewportHeight, 1333.333333));
  const fittedTransform = `translate(${pitch.offsetX / sourceWidth * 100}%, ${pitch.offsetY / sourceHeight * 100}%) rotate(${pitch.rotationDegrees}deg) scale(${pitch.zoom})`;
  const objectLength = (size: number) => (compact || fit) ? `${size / 10}cqw` : `${size}px`;

  function renderObject(object: PreviewObject) {
    const left = `${object.x}%`;
    const top = `${object.y}%`;

    if (object.type === "team1" || object.type === "team2") {
      const size = object.size ?? 30;
      const fallbackColor =
        object.type === "team1" ? settings.team1Color : settings.team2Color;
      const effectiveDisplayMode =
        object.playerDisplayModeOverride ?? settings.playerDisplayMode;
      const shouldShowNumber =
        effectiveDisplayMode === "number" || effectiveDisplayMode === "both";
      const shouldShowName =
        effectiveDisplayMode === "name" || effectiveDisplayMode === "both";
      const playerShape = object.playerShape ?? "circle";

      return (
        <div
          key={object.id}
          className="absolute z-20 flex flex-col items-center"
          style={{
            left,
            top,
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            className="flex items-center justify-center border-2 border-black font-bold shadow-sm"
            style={{
              width: objectLength(size),
              height: objectLength(size),
              fontSize: objectLength(Math.max(10, size * 0.42)),
              backgroundColor: object.fillColor || fallbackColor,
              borderWidth: (compact || fit) ? "1px" : undefined,
              color: object.textColor || settings.playerTextColor,
              borderRadius: playerShape === "square" ? "8px" : "9999px",
              clipPath:
                playerShape === "triangle"
                  ? "polygon(50% 0%, 100% 100%, 0% 100%)"
                  : playerShape === "diamond"
                    ? "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
                    : undefined,
            }}
          >
            {shouldShowNumber ? object.label : ""}
          </div>

          {shouldShowName && object.playerName && (
            <div
              className="mt-1 max-w-[90px] rounded bg-white/85 px-1 text-center font-bold leading-tight text-slate-900 shadow-sm"
              style={{
                fontSize: objectLength(Math.max(9, object.nameFontSize ?? size * 0.3)),
              }}
            >
              {object.playerName}
            </div>
          )}
        </div>
      );
    }

    if (object.type === "cone") {
      const size = object.size ?? 17;

      return (
        <div
          key={object.id}
          className="absolute z-20 flex items-center justify-center rounded-full border-2 border-black"
          style={{
            left,
            top,
            width: objectLength(size),
            height: objectLength(size),
            backgroundColor: object.fillColor || settings.coneColor,
            borderWidth: (compact || fit) ? "1px" : undefined,
            transform: "translate(-50%, -50%)",
          }}
        >
          <span
            className="rounded-full bg-white"
            style={{ width: objectLength(size * 0.35), height: objectLength(size * 0.35) }}
          />
        </div>
      );
    }

    if (object.type === "textBox") {
      const width = object.size ?? 120;
      const fontSize = object.fontSize ?? 20;

      return (
        <div
          key={object.id}
          className="absolute z-20 whitespace-pre-wrap break-words rounded-lg border border-slate-500/40 bg-white/70 px-2 py-1 text-center font-bold leading-tight shadow-sm"
          style={{
            left,
            top,
            width: objectLength(width),
            minHeight: objectLength(Math.max(fontSize + 18, 44)),
            transform: "translate(-50%, -50%)",
            color: object.textColor || "#111827",
            fontSize: objectLength(fontSize),
          }}
        >
          {object.textContent || "Text"}
        </div>
      );
    }

    const assetPath =
      object.type === "ball"
        ? PREVIEW_ASSETS.ball
        : object.type === "mannequin"
          ? PREVIEW_ASSETS.mannequin
          : object.type === "miniGoal"
            ? PREVIEW_ASSETS.miniGoal
            : object.type === "fullGoal"
              ? PREVIEW_ASSETS.fullGoal
              : "";

    if (!assetPath) {
      return null;
    }

    const width =
      object.size ??
      (object.type === "miniGoal" ? 45 : object.type === "fullGoal" ? 110 : 32);

    const height =
      object.type === "mannequin"
        ? width * 1.6
        : object.type === "miniGoal"
          ? width * 0.625
          : object.type === "fullGoal"
            ? width * 0.5
            : width;

    return (
      <img
        key={object.id}
        src={assetPath}
        alt=""
        draggable={false}
        className="absolute z-20 object-contain drop-shadow-sm"
        style={{
          left,
          top,
          width: objectLength(width),
          height: objectLength(height),
          transform: `translate(-50%, -50%) rotate(${object.rotation}deg)`,
        }}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col items-center justify-center gap-2">
      {frames.length > 1 && (
        <div className="flex max-h-[25dvh] w-full max-w-[520px] shrink-0 flex-wrap items-center justify-center gap-2 overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              if (fit && isPlaying) { setIsPlaying(false); return; }
              setActiveFrameIndex(0);
              setIsPlaying(true);
            }}
            className="rounded-lg bg-[#0d2140] px-3 py-2 text-xs font-semibold text-white hover:bg-[#17345f]"
          >
            {isPlaying ? (fit ? "Pause" : "Playing...") : "Play Animation"}
          </button>

          {frames.map((frame, index) => (
            <button
              key={frame.id}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setActiveFrameIndex(index);
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                index === activeFrameIndex
                  ? "border-[#0d2140] bg-[#0d2140] text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {frame.name}
            </button>
          ))}
        </div>
      )}

      <div className={fit ? "flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden [container-type:size]" : "contents"}>
      <div className={compact ? "relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-white" : fit ? `relative shrink-0 overflow-hidden rounded-lg bg-white ${previewTransform}` : "relative aspect-[3/4] h-[620px] max-h-full max-w-full overflow-hidden rounded-lg bg-white shadow-inner"} style={fit ? { width: "min(100cqw, 75cqh)", height: "auto", aspectRatio: "3 / 4", containerType: "inline-size" } : compact ? { containerType: "inline-size" } : undefined}>
        <div className="absolute inset-0" style={fit ? { transform: fittedTransform, transformOrigin: "top left" } : undefined}>
        <div
          className="absolute inset-0"
          style={{
            transform: fit ? undefined : `translate(${pitch.offsetX}px, ${pitch.offsetY}px) rotate(${pitch.rotationDegrees}deg) scale(${pitch.zoom})`,
            transformOrigin: "center center",
          }}
        >
          <CodedPitchBackground background={pitch.background} />
        </div>

        <svg
          className="absolute inset-0 z-10 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {lines.map((line) => renderPreviewLine(line, compact))}
        </svg>

        {objects.map((object) => renderObject(object))}
        </div>
      </div>
      </div>
    </div>
  );
}

export default function ActivityViewClient({
  activityId,
}: ActivityViewClientProps) {
  const router = useRouter();

  const [activity, setActivity] = useState<Activity | undefined>(undefined);
  const [activitySource, setActivitySource] = useState<
    "supabase" | "local" | "mock" | undefined
  >(undefined);
  const [hasLoaded, setHasLoaded] = useState(false);
  const viewport = useActivityViewportHeight(hasLoaded && !!activity);
  const [downloadMessage, setDownloadMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isCreatingCopy, setIsCreatingCopy] = useState(false);
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [creatorDisplayName, setCreatorDisplayName] = useState("—");
  const [metadataDraft, setMetadataDraft] = useState<InlineMetadataDraft | null>(null);
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);
  const [metadataMessage, setMetadataMessage] = useState("");
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [detailsDraft, setDetailsDraft] = useState("");
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [detailsMessage, setDetailsMessage] = useState("");
  const hasUnsavedDetails = isEditingDetails && detailsDraft !== (activity?.activityDetails ?? "");

  useEffect(() => {
    if (activity) {
      setMetadataDraft(activityToInlineMetadataDraft(activity));
    } else {
      setMetadataDraft(null);
    }
    setMetadataMessage("");
    setIsEditingDetails(false);
    setDetailsDraft("");
    setDetailsMessage("");
  }, [activity?.id]);

  const hasUnsavedMetadataChanges = useMemo(() => {
    if (!activity || !metadataDraft) {
      return false;
    }

    return (
      JSON.stringify(metadataDraft) !==
      JSON.stringify(activityToInlineMetadataDraft(activity))
    );
  }, [activity, metadataDraft]);

  function confirmDiscardMetadataChanges() {
    if (!hasUnsavedMetadataChanges && !hasUnsavedDetails && !isSavingDetails && !isSavingMetadata) {
      return true;
    }

    return window.confirm(
      "You have unsaved activity changes. Leave without saving?"
    );
  }

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedMetadataChanges && !hasUnsavedDetails && !isSavingDetails && !isSavingMetadata) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    }

    function handleLinkClick(event: MouseEvent) {
      if (!hasUnsavedMetadataChanges && !hasUnsavedDetails && !isSavingDetails && !isSavingMetadata) {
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

      const href = link.getAttribute("href");

      if (!href || href === "#" || link.target === "_blank" || link.download) {
        return;
      }

      if (!confirmDiscardMetadataChanges()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleLinkClick, true);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleLinkClick, true);
    };
  }, [hasUnsavedMetadataChanges, hasUnsavedDetails, isSavingDetails, isSavingMetadata]);

  async function recordActivityOpen(activityIdToRecord: string) {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;

    if (!userId) {
      return;
    }

    await recordRecentActivityOpen(userId, activityIdToRecord);
  }

  useEffect(() => {
    let isMounted = true;

    async function loadCreatorDisplayName() {
      const displayName = await getUserDisplayName(activity?.createdBy);

      if (isMounted) {
        setCreatorDisplayName(displayName);
      }
    }

    loadCreatorDisplayName();

    return () => {
      isMounted = false;
    };
  }, [activity?.createdBy]);

  useEffect(() => {
    let isMounted = true;

    async function loadCurrentProfile() {
      try {
        const profile = await getCurrentUserProfile();
        if (isMounted) {
          setCurrentProfile(profile ?? null);
        }
      } catch (error) {
        console.error("Unable to load current user permissions.", error);
        if (isMounted) {
          setCurrentProfile(null);
        }
      }
    }

    loadCurrentProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadActivity() {
      setHasLoaded(false);
      setDownloadMessage("");
      setActionMessage("");
      setShowDeleteConfirm(false);

      try {
        const supabaseActivity = await getSupabaseActivityById(activityId);

        if (!isMounted) {
          return;
        }

        if (supabaseActivity) {
          setActivity(supabaseActivity);
          setActivitySource("supabase");
          void recordActivityOpen(supabaseActivity.id).catch((error) => {
            console.error("Unable to record recent activity view.", error);
          });
          setHasLoaded(true);
          return;
        }
      } catch (error) {
        console.error("Unable to load activity from Supabase.", error);
      }

      const storedActivity = getStoredActivityById(activityId);

      if (storedActivity) {
        if (!isMounted) {
          return;
        }

        setActivity(storedActivity);
        setActivitySource("local");
        setHasLoaded(true);
        return;
      }

      const mockActivity = mockActivities.find((item) => item.id === activityId);

      if (!isMounted) {
        return;
      }

      setActivity(mockActivity);
      setActivitySource(mockActivity ? "mock" : undefined);
      setHasLoaded(true);
    }

    loadActivity();

    return () => {
      isMounted = false;
    };
  }, [activityId]);

  async function handleSaveMetadata() {
    if (
      !activity ||
      activitySource !== "supabase" ||
      !metadataDraft ||
      isSavingMetadata ||
      isSavingDetails ||
      !canManageCurrentActivity
    ) {
      return;
    }

    setMetadataMessage("");
    setActionMessage("");
    setDownloadMessage("");

    if (!isValidInlineMetadataDraft(metadataDraft)) {
      setMetadataMessage(
        "Number of Players must be blank or a whole number greater than 0."
      );
      return;
    }

    const savingDetails = hasUnsavedDetails;
    setDetailsMessage("");
    setIsSavingMetadata(true);

    try {
      const updatedActivity = await updateSupabaseActivityPreviewMetadata(
        activity.id,
        {
          fieldLocation: metadataDraft.fieldLocation,
          gamePhase: metadataDraft.gamePhase,
          category: metadataDraft.category,
          numberOfPlayers: metadataDraft.numberOfPlayers.trim()
            ? Number(metadataDraft.numberOfPlayers)
            : "",
          positionsInvolved: metadataDraft.positionsInvolved,
          visibility: metadataDraft.visibility,
          ...(savingDetails ? { activityDetails: detailsDraft } : {}),
        }
      );

      setActivity(updatedActivity);
      setMetadataDraft(activityToInlineMetadataDraft(updatedActivity));
      if (isEditingDetails) {
        setIsEditingDetails(false);
        setDetailsDraft("");
      }
      if (savingDetails) setDetailsMessage("Details saved.");
      setMetadataMessage(savingDetails ? "Metadata and details saved." : "Metadata saved.");
      router.refresh();
    } catch (error) {
      console.error("Unable to save activity metadata.", error);
      setMetadataMessage(
        error instanceof Error
          ? error.message
          : "Metadata could not be saved."
      );
    } finally {
      setIsSavingMetadata(false);
    }
  }


  async function handleSaveDetails() {
    if (!activity || activitySource !== "supabase" || !canManageCurrentActivity || !isEditingDetails || isSavingDetails || isSavingMetadata) return;
    if (!hasUnsavedDetails) {
      setIsEditingDetails(false);
      return;
    }
    setIsSavingDetails(true);
    setDetailsMessage("");
    try {
      const updated = await updateSupabaseActivityDetails(activity.id, detailsDraft);
      setActivity(updated);
      setIsEditingDetails(false);
      setDetailsMessage("Details saved.");
      router.refresh();
    } catch (error) {
      console.error("Unable to save activity details.", error);
      setDetailsMessage(error instanceof Error ? error.message : "Activity details could not be saved. Please try again.");
    } finally {
      setIsSavingDetails(false);
    }
  }

  function cancelDetailsEditing() {
    if (isSavingDetails || isSavingMetadata) return;
    if (hasUnsavedDetails && !window.confirm("Discard unsaved activity details?")) return;
    setIsEditingDetails(false);
    setDetailsDraft("");
    setDetailsMessage("");
  }

  async function handleCreateCopy() {
    if (!confirmDiscardMetadataChanges()) {
      return;
    }

    if (!activity || activitySource !== "supabase") {
      return;
    }

    setDownloadMessage("");
    setShowDeleteConfirm(false);
    setActionMessage("");
    setIsCreatingCopy(true);

    try {
      if (activity.isCurriculumActivity) { router.push(`/create/curriculum/${activity.id}`); return; }
      const copiedActivity = await duplicateSupabaseActivity(activity.id);
      router.push(`/activity/${copiedActivity.id}/edit`);
    } catch (error) {
      console.error("Supabase activity copy failed.", error);
      setActionMessage("This activity could not be copied. Please try again.");
      setIsCreatingCopy(false);
    }
  }


  function handleDeleteClick() {
    if (!confirmDiscardMetadataChanges()) return;
    setDownloadMessage("");
    setActionMessage("");

    if (!activity) {
      return;
    }

    if (activitySource === "mock") {
      setActionMessage(
        "Only imported activities can be deleted for now. Sample activities are read-only."
      );
      setShowDeleteConfirm(false);
      return;
    }

    setShowDeleteConfirm(true);
  }

  async function handleConfirmDelete() {
    if (!activity) {
      return;
    }

    if (activitySource === "supabase") {
      try {
        await deleteSupabaseActivity(activity.id);
        router.push("/search");
        return;
      } catch (error) {
        console.error("Supabase delete failed.", error);
        setActionMessage("This activity could not be deleted from Supabase.");
        setShowDeleteConfirm(false);
        return;
      }
    }

    const deleted = deleteStoredActivity(activity.id);

    if (!deleted) {
      setActionMessage("This activity could not be deleted.");
      setShowDeleteConfirm(false);
      return;
    }

    router.push("/search");
  }

  const canManageCurrentActivity =
    activitySource !== "supabase" || canManageActivity(activity, currentProfile);
  const showCreateCopy =
    activitySource === "supabase" &&
    Boolean(currentProfile);

  if (!hasLoaded) {
    return (
      <ProtectedPage>
        <main className="min-h-screen bg-slate-100 text-slate-900">
          <AppHeader />

          <section className="mx-auto max-w-6xl px-8 py-10">
            <div className="rounded-xl bg-white p-6 shadow-sm">
              Loading activity...
            </div>
          </section>
        </main>
      </ProtectedPage>
    );
  }

  if (!activity) {
    return (
      <ProtectedPage>
        <main className="min-h-screen bg-slate-100 text-slate-900">
          <AppHeader />

          <section className="mx-auto max-w-6xl px-8 py-10">
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h2 className="text-2xl font-bold">Activity not found</h2>
              <p className="mt-2 text-slate-600">
                The activity you are looking for does not exist.
              </p>

              <Link
                href="/search"
                className="mt-6 inline-block rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white"
              >
                Back to Search Results
              </Link>
            </div>
          </section>
        </main>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage>
      <main className="min-h-screen bg-slate-100 text-slate-900">
        <AppHeader />

        <section className="mx-auto max-w-[1800px] px-3 py-3 sm:px-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="min-w-0 flex-1 basis-[20rem] break-words text-2xl font-bold">{activity.activityName}</h2>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => { if (confirmDiscardMetadataChanges()) router.push("/search"); }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700"
              >
                Close
              </button>

              <Link
                href="/my-activities"
                className="rounded-lg border border-[#0d2140] bg-white px-4 py-2 font-semibold text-[#0d2140]"
              >
                My Activities
              </Link>

              <Link
                href="/"
                className="rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white"
              >
                Home
              </Link>
            </div>
          </div>

          <div ref={viewport.ref} style={{ "--activity-available": `${viewport.height ?? 560}px` } as React.CSSProperties} className="grid items-start gap-3 lg:h-[var(--activity-available)] lg:grid-cols-[1.4fr_1fr] lg:items-stretch">
            <section className="flex h-[var(--activity-available)] min-h-0 min-w-0 flex-col rounded-xl bg-white p-3 shadow-sm lg:h-full">
              <div className="flex flex-col items-start gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    Large Activity Preview
                  </h3>

                  {activity.hidden && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                      Hidden — admin only
                    </span>
                  )}
                </div>

                <div className="flex w-full flex-wrap items-center gap-1.5 [&>button]:inline-flex [&>button]:h-[30px] [&>button]:items-center [&>button]:whitespace-nowrap [&>button]:px-2.5 [&>button]:py-0 [&>button]:text-xs [&>a]:inline-flex [&>a]:h-[30px] [&>a]:items-center [&>a]:whitespace-nowrap [&>a]:px-2.5 [&>a]:py-0 [&>a]:text-xs">
                  <ActivityDownloadButton
                    activity={activity}
                    onMessage={setDownloadMessage}
                    className="[&>button]:h-[30px] [&>button]:whitespace-nowrap [&>button]:px-2.5 [&>button]:py-0 [&>button]:text-xs"
                  />
                  {activitySource === "supabase" && !activity.hidden && !activity.isCurriculumActivity && <ActivityShareButton activityId={activity.id}/>}
                  {activitySource === "supabase" && (
                    <AddToSessionButton activityId={activity.id} onMessage={setActionMessage} />
                  )}

                  {activity.isCurriculumActivity && <span className="self-center text-xs font-semibold text-[#0d2140]">Official Curriculum</span>}
                  {showCreateCopy && (
                    <button
                      type="button"
                      onClick={handleCreateCopy}
                      disabled={isCreatingCopy}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isCreatingCopy ? "Creating Copy..." : "Create Copy"}
                    </button>
                  )}

                  {canManageCurrentActivity && (
                    <>
                      <Link
                        href={`/activity/${activity.id}/edit`}
                        className="rounded-lg border border-[#0d2140] bg-white px-3 py-1.5 text-sm font-semibold text-[#0d2140]"
                      >
                        {activity.creatorState ? "Edit Activity" : "Edit Metadata"}
                      </Link>

                      <button
                        type="button"
                        onClick={handleDeleteClick}
                        className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold text-red-700"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>

              {showDeleteConfirm && (
                <div className="mt-2 max-h-[25dvh] shrink-0 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <div className="font-semibold">
                    Delete this activity permanently?
                  </div>
                  <div className="mt-1">
                    This removes the activity and its uploaded file.
                  </div>

                  <div className="mt-4 flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="rounded-lg border border-red-300 bg-white px-4 py-2 font-semibold text-red-700"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmDelete}
                      className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white"
                    >
                      Delete Activity
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-2 flex min-h-0 flex-1 flex-col">
              <ViewportActivityPreview title={activity.activityName}>
                {activity.previewDataUrl &&
                activity.fileType === "application/pdf" ? (
                  <iframe
                    src={fitPdfUrl(activity.previewDataUrl)}
                    title={`${activity.activityName} PDF preview`}
                    className={fittedPdfClass}
                  />
                ) : activity.creatorState && getActivityCreatorFrames(activity.creatorState).length > 1 ? (
                  <CreatorStateActivityPreview activity={activity} fit />
                ) : activity.previewDataUrl ? (
                  <img
                    src={activity.previewDataUrl}
                    alt={`${activity.activityName} preview`}
                    className={fittedImageClass}
                  />
                ) : activity.creatorState ? (
                  <CreatorStateActivityPreview activity={activity} fit />
                ) : (
                  <div>
                    <div className="font-semibold">
                      PNG/PDF viewer placeholder
                    </div>
                    <div className="mt-2 text-sm">
                      Large preview will show here
                    </div>

                    {activity.fileName && (
                      <div className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
                        Imported file: {activity.fileName}
                      </div>
                    )}
                  </div>
                )}
              </ViewportActivityPreview>
              </div>

              {downloadMessage && (
                <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
                  {downloadMessage}
                </div>
              )}

              {actionMessage && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                  {actionMessage}
                </div>
              )}



            </section>

            <section className="min-h-0 min-w-0 rounded-xl bg-white p-3 shadow-sm lg:h-full lg:overflow-y-auto">
              <h3 className="text-base font-semibold text-slate-900">Activity Metadata</h3>

              <div className="mt-3 grid gap-5 text-sm">
                <div>
                  <div className="font-semibold text-slate-700">
                    Activity Name
                  </div>
                  <div className="mt-1 text-slate-600">
                    {activity.activityName}
                  </div>
                </div>

                {metadataDraft && (
                  <InlineActivityMetadataFields
                    activity={activity}
                    canEdit={canManageCurrentActivity && activitySource === "supabase"}
                    draft={metadataDraft}
                    onDraftChange={setMetadataDraft}
                    disabled={isSavingMetadata || isSavingDetails}
                  />
                )}

                {canManageCurrentActivity && activitySource === "supabase" && (
                  <div className="-mt-3 flex flex-wrap items-center justify-end gap-2">
                    <button type="button" onClick={handleSaveMetadata} disabled={isSavingMetadata || isSavingDetails || !metadataDraft} className="rounded border border-[#0d2140] bg-[#0d2140] px-4 py-1 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                      {isSavingMetadata ? "Saving..." : "Save"}
                    </button>
                  </div>
                )}
                {metadataMessage && <div role="status" className={`-mt-3 text-xs ${(metadataMessage === "Metadata saved." || metadataMessage === "Metadata and details saved.") ? "text-blue-700" : "text-red-700"}`}>{metadataMessage}</div>}

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-700">Activity Details</div>
                    {canManageCurrentActivity && activitySource === "supabase" && (
                      isEditingDetails ? (
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={cancelDetailsEditing} disabled={isSavingDetails || isSavingMetadata} className="h-7 rounded border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 disabled:opacity-60">Cancel</button>
                          <button type="button" onClick={handleSaveDetails} disabled={isSavingDetails || isSavingMetadata} className="h-7 rounded bg-[#0d2140] px-3 text-xs font-semibold text-white disabled:opacity-60">{isSavingDetails || isSavingMetadata ? "Saving..." : "Save Details"}</button>
                        </div>
                      ) : (
                        <button type="button" title="Edit activity details" aria-label="Edit activity details" disabled={isSavingMetadata} onClick={() => { setDetailsDraft(activity.activityDetails ?? ""); setDetailsMessage(""); setIsEditingDetails(true); }} className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-[#0d2140] hover:bg-slate-100 disabled:opacity-60">
                          <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m16 3 5 5-12 12-6 1 1-6L16 3Z"/><path d="m13 6 5 5"/></svg>
                        </button>
                      )
                    )}
                  </div>
                  {detailsMessage && <div role="status" className={`mt-1 text-xs ${detailsMessage === "Details saved." ? "text-blue-700" : "text-red-700"}`}>{detailsMessage}</div>}
                  {isEditingDetails && canManageCurrentActivity && activitySource === "supabase" ? (
                    <div className="mt-2">
                      <ActivityDetailsEditor value={detailsDraft} onChange={setDetailsDraft} disabled={isSavingDetails || isSavingMetadata} expanded placeholder="Describe setup, rules, coaching points, progressions, or constraints." />
                    </div>
                  ) : (
                    <ActivityDetailsMarkdown value={activity.activityDetails} className="mt-1 text-slate-600" />
                  )}
                </div>

                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <div>
                    <div className="font-semibold text-slate-700">
                      Created Date
                    </div>
                    <div className="mt-1 text-slate-600">
                      {formatDate(activity.createdAt)}
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-slate-700">
                      Last Updated
                    </div>
                    <div className="mt-1 text-slate-600">
                      {formatDate(activity.updatedAt)}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700">
                    Created By
                  </div>
                  <div className="mt-1 text-slate-600">
                    {creatorDisplayName}
                  </div>
                </div>

                {canManageCurrentActivity && activitySource === "supabase" && (
                  <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
                    {metadataMessage && <span className={`text-xs ${(metadataMessage === "Metadata saved." || metadataMessage === "Metadata and details saved.") ? "text-blue-700" : "text-red-700"}`}>{metadataMessage}</span>}
                    <button
                      type="button"
                      onClick={handleSaveMetadata}
                      disabled={isSavingMetadata || isSavingDetails || !metadataDraft}
                      className="rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSavingMetadata ? "Saving..." : "Save"}
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        </section>
      </main>
    </ProtectedPage>
  );
}