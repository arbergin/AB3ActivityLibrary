// Match the iOS planner's translucent diagonal strokes with transparent gaps.
export const SHAPE_STRIPE_OPACITY = 0.45;
export const SHAPE_STRIPE_SPACING = 2;
export const SHAPE_STRIPE_WIDTH = 0.875;

// The caller has already constructed the shape path. Preserve it for the outline.
export function fillStripedShape(
  context: CanvasRenderingContext2D,
  color: string,
  x: number, y: number, width: number, height: number,
  canvasWidth: number, canvasHeight: number,
) {
  if (![x, y, width, height, canvasWidth, canvasHeight].every(Number.isFinite) || width <= 0 || height <= 0 || canvasWidth <= 0 || canvasHeight <= 0) return;
  context.save();
  context.clip();
  context.globalAlpha *= SHAPE_STRIPE_OPACITY;
  context.strokeStyle = color;
  context.setLineDash([]);
  const spacing = canvasWidth * SHAPE_STRIPE_SPACING / 100;
  const slope = canvasWidth / canvasHeight;
  context.lineWidth = canvasWidth * SHAPE_STRIPE_WIDTH / 100;
  context.lineCap = "butt";
  const stripes = new Path2D();
  for (let start = x - height * slope; start <= x + width; start += spacing) {
    stripes.moveTo(start, y);
    stripes.lineTo(start + height * slope, y + height);
  }
  context.stroke(stripes);
  context.restore();
}
