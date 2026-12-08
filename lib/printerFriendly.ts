import type { ActivityCreatorState, ActivityCreatorLine } from "@/types/activity";

export const PRINTER_FRIENDLY_KEY = "ab3-printer-friendly-export";

export function hasGreenPitch(state?: ActivityCreatorState): boolean {
  if (!state) return false;
  const background = "pitch" in state ? state.pitch?.background : state.selectedPitchBackground;
  return background === "pitchGreen" || background === "pitchGreenTilted" || background === "greenBlank";
}

// Only line strokes change. Player colors, shape fills, and all geometry are preserved.
export function printerFriendlyLine(line: ActivityCreatorLine): ActivityCreatorLine {
  const color = line.color;
  let channels: number[] | undefined;
  let opacity = 1;
  if (typeof color === "object" && color !== null) {
    channels = [color.red, color.green, color.blue].map(v => v * 255);
    opacity = color.opacity ?? 1;
  } else if (typeof color === "string") {
    const value = color.trim().toLowerCase();
    if (value === "white") channels = [255,255,255];
    else if (value === "yellow") channels = [255,255,0];
    else if (/^#[0-9a-f]{3,4}$|^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(value)) {
      const hex = value.slice(1);
      const expanded = hex.length <= 4 ? [...hex].map(c => c+c).join("") : hex;
      channels = [0,2,4].map(i => parseInt(expanded.slice(i,i+2),16));
      if (expanded.length === 8) opacity = parseInt(expanded.slice(6,8),16)/255;
    } else {
      const rgb = value.match(/^rgba?\(\s*(\d+(?:\.\d+)?%?)\s*[, ]\s*(\d+(?:\.\d+)?%?)\s*[, ]\s*(\d+(?:\.\d+)?%?)(?:\s*[,/]\s*(\d+(?:\.\d+)?%?))?\s*\)$/);
      if (rgb) {
        channels = rgb.slice(1,4).map(v => parseFloat(v) * (v.endsWith("%") ? 2.55 : 1));
        if (rgb[4]) opacity = parseFloat(rgb[4]) / (rgb[4].endsWith("%") ? 100 : 1);
      }
    }
  }
  if (!channels) return line;
  const [r,g,b] = channels;
  const white = Math.min(r,g,b) >= 235 && Math.max(r,g,b)-Math.min(r,g,b) <= 20;
  // Includes the web creator's Yellow preset (#facc15) and pure yellow.
  const yellow = r >= 200 && g >= 165 && b <= 100 && r-b >= 100 && g-b >= 90 && g/r >= 0.72;
  return white || yellow ? {...line, color: opacity >= 1 ? "#000000" : `rgba(0, 0, 0, ${Math.max(0, Math.min(1, opacity))})`} : line;
}
