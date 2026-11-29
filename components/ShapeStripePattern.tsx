"use client";
import { useId } from "react";
import { SHAPE_STRIPE_OPACITY, SHAPE_STRIPE_SPACING, SHAPE_STRIPE_WIDTH } from "@/lib/shapeStripeFill";

export default function ShapeStripePattern({ color, children }: { color: string; children: (fill: string) => React.ReactNode }) {
  const id = `shape-stripes-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const spacing = SHAPE_STRIPE_SPACING;
  return <g>
    <defs><pattern id={id} patternUnits="userSpaceOnUse" width={spacing} height={spacing}>
      <path d={`M${-spacing} 0 L0 ${spacing} M0 0 L${spacing} ${spacing} M${spacing} 0 L${2 * spacing} ${spacing}`} stroke={color} strokeOpacity={SHAPE_STRIPE_OPACITY} strokeWidth={SHAPE_STRIPE_WIDTH} fill="none" />
    </pattern></defs>
    {children(`url(#${id})`)}
  </g>;
}
