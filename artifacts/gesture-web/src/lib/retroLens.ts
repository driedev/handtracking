import { distance2D, getFingersUp, type Point } from "@/lib/gestureDetector";

export type RetroLensFilterId =
  | "normal"
  | "dual-tone"
  | "thermal"
  | "sketch"
  | "grayscale"
  | "vintage"
  | "negative"
  | "glitch"
  | "cyberpunk"
  | "pixelated";

export type RetroLensMode = "2d" | "3d";
export type RetroLensQuality = "low" | "medium" | "high";

export type RetroLensFilter = {
  id: RetroLensFilterId;
  label: string;
  description: string;
  colour: string;
  neon: string;
};

export const RETROLENS_FILTERS: readonly RetroLensFilter[] = [
  { id: "normal", label: "Normal", description: "Clean portal feed", colour: "#e2e8f0", neon: "#00e5ff" },
  { id: "dual-tone", label: "Dual Tone", description: "Indigo + cyan split", colour: "#a78bfa", neon: "#c084fc" },
  { id: "thermal", label: "Thermal", description: "Heat-map vision", colour: "#fb7185", neon: "#fb7185" },
  { id: "sketch", label: "Sketch", description: "High-contrast ink", colour: "#f8fafc", neon: "#f8fafc" },
  { id: "grayscale", label: "Grayscale", description: "Classic monochrome", colour: "#cbd5e1", neon: "#e2e8f0" },
  { id: "vintage", label: "Vintage", description: "Sepia film wash", colour: "#fbbf24", neon: "#ffd166" },
  { id: "negative", label: "Negative", description: "Inverted light", colour: "#67e8f9", neon: "#67e8f9" },
  { id: "glitch", label: "Glitch", description: "Signal distortion", colour: "#f472b6", neon: "#22d3ee" },
  { id: "cyberpunk", label: "Cyberpunk", description: "Neon magenta / cyan", colour: "#f0abfc", neon: "#e879f9" },
  { id: "pixelated", label: "Pixelated", description: "Low-res portal", colour: "#4ade80", neon: "#4ade80" },
];

export const RETROLENS_QUALITY: Record<RetroLensQuality, { label: string; detectFps: number; pixelSize: number }> = {
  low: { label: "Low", detectFps: 15, pixelSize: 14 },
  medium: { label: "Medium", detectFps: 24, pixelSize: 9 },
  high: { label: "High", detectFps: 30, pixelSize: 5 },
};

export type TrackedRetroHand = {
  handedness: "Left" | "Right";
  landmarks: Point[];
  confidence: number;
};

export type PortalGeometry = {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  angle: number;
};

export type PortalState = {
  active: boolean;
  hands: number;
  separated: boolean;
  bothFists: boolean;
};

export function isFist(landmarks: Point[]) {
  if (landmarks.length < 21) return false;
  return getFingersUp(landmarks).every((finger) => !finger);
}

export function isThumbPinkyPinched(landmarks: Point[]) {
  if (landmarks.length < 21) return false;
  return distance2D(landmarks[4], landmarks[20]) < 0.11;
}

export function getPortalGeometry(
  hands: TrackedRetroHand[],
  width: number,
  height: number,
): PortalGeometry | null {
  const left = hands.find((hand) => hand.handedness === "Left");
  const right = hands.find((hand) => hand.handedness === "Right");
  const leftPalm = left?.landmarks[9] ?? left?.landmarks[0];
  const rightPalm = right?.landmarks[9] ?? right?.landmarks[0];
  if (!leftPalm || !rightPalm || left!.confidence < 0.35 || right!.confidence < 0.35) return null;

  const normalizedDistance = distance2D(leftPalm, rightPalm);
  if (normalizedDistance < 0.18) return null;

  const leftX = leftPalm.x * width;
  const leftY = leftPalm.y * height;
  const rightX = rightPalm.x * width;
  const rightY = rightPalm.y * height;
  const pixelDistance = Math.hypot(rightX - leftX, rightY - leftY);
  const portalWidth = Math.min(width * 0.92, Math.max(130, pixelDistance * 1.55));

  return {
    centerX: (leftX + rightX) / 2,
    centerY: (leftY + rightY) / 2,
    width: portalWidth,
    height: Math.min(height * 0.78, Math.max(90, portalWidth * 0.62)),
    angle: Math.atan2(rightY - leftY, rightX - leftX),
  };
}

function ensureCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

function thermalColour(luma: number) {
  const stops = [
    [8, 0, 0, 35],
    [52, 26, 0, 150],
    [104, 0, 108, 255],
    [164, 232, 28, 80],
    [220, 255, 224, 0],
  ] as const;
  for (let index = 1; index < stops.length; index++) {
    if (luma <= stops[index][0]) {
      const from = stops[index - 1];
      const to = stops[index];
      const ratio = (luma - from[0]) / (to[0] - from[0]);
      return [
        from[1] + (to[1] - from[1]) * ratio,
        from[2] + (to[2] - from[2]) * ratio,
        from[3] + (to[3] - from[3]) * ratio,
      ];
    }
  }
  return [255, 255, 0];
}

function renderPixelMap(
  source: HTMLCanvasElement,
  target: HTMLCanvasElement,
  filterId: RetroLensFilterId,
) {
  const sourceCtx = source.getContext("2d", { willReadFrequently: true });
  const targetCtx = target.getContext("2d");
  if (!sourceCtx || !targetCtx) return;
  const image = sourceCtx.getImageData(0, 0, source.width, source.height);
  const output = targetCtx.createImageData(image.width, image.height);
  for (let index = 0; index < image.data.length; index += 4) {
    const r = image.data[index];
    const g = image.data[index + 1];
    const b = image.data[index + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (filterId === "thermal") {
      const [nextR, nextG, nextB] = thermalColour(luma);
      output.data[index] = nextR;
      output.data[index + 1] = nextG;
      output.data[index + 2] = nextB;
    } else {
      const tone = luma / 255;
      output.data[index] = 20 + tone * 45;
      output.data[index + 1] = 30 + tone * 190;
      output.data[index + 2] = 70 + tone * 185;
    }
    output.data[index + 3] = image.data[index + 3];
  }
  targetCtx.putImageData(output, 0, 0);
}

function prepareFilteredSource(
  source: HTMLCanvasElement,
  filtered: HTMLCanvasElement,
  pixel: HTMLCanvasElement,
  filterId: RetroLensFilterId,
  quality: RetroLensQuality,
) {
  const width = source.width;
  const height = source.height;
  ensureCanvas(filtered, width, height);
  const filteredCtx = filtered.getContext("2d", { willReadFrequently: true });
  if (!filteredCtx) return;
  filteredCtx.setTransform(1, 0, 0, 1, 0, 0);
  filteredCtx.clearRect(0, 0, width, height);
  filteredCtx.imageSmoothingEnabled = quality !== "low";

  if (filterId === "thermal" || filterId === "dual-tone") {
    renderPixelMap(source, filtered, filterId);
  } else if (filterId === "pixelated") {
    const scale = RETROLENS_QUALITY[quality].pixelSize;
    const smallWidth = Math.max(1, Math.floor(width / scale));
    const smallHeight = Math.max(1, Math.floor(height / scale));
    ensureCanvas(pixel, smallWidth, smallHeight);
    const pixelCtx = pixel.getContext("2d");
    if (!pixelCtx) return;
    pixelCtx.imageSmoothingEnabled = false;
    pixelCtx.clearRect(0, 0, smallWidth, smallHeight);
    pixelCtx.drawImage(source, 0, 0, smallWidth, smallHeight);
    filteredCtx.imageSmoothingEnabled = false;
    filteredCtx.drawImage(pixel, 0, 0, smallWidth, smallHeight, 0, 0, width, height);
  } else {
    const cssFilter: Record<RetroLensFilterId, string> = {
      normal: "none",
      "dual-tone": "none",
      thermal: "none",
      sketch: "grayscale(1) contrast(2.1) brightness(1.15)",
      grayscale: "grayscale(1) contrast(1.15)",
      vintage: "sepia(0.72) saturate(1.35) contrast(1.06) brightness(1.04)",
      negative: "invert(1) contrast(1.08)",
      glitch: "saturate(1.8) contrast(1.3) hue-rotate(18deg)",
      cyberpunk: "saturate(2.2) contrast(1.3) hue-rotate(155deg) brightness(1.05)",
      pixelated: "none",
    };
    filteredCtx.filter = cssFilter[filterId];
    filteredCtx.drawImage(source, 0, 0);
    filteredCtx.filter = "none";
  }
}

function drawPortalSurface(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  filtered: HTMLCanvasElement,
  geometry: PortalGeometry,
  filterId: RetroLensFilterId,
  now: number,
  quality: RetroLensQuality,
) {
  ctx.save();
  ctx.translate(geometry.centerX, geometry.centerY);
  ctx.rotate(geometry.angle);
  ctx.beginPath();
  ctx.ellipse(0, 0, geometry.width / 2, geometry.height / 2, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.96;
  ctx.drawImage(filtered, -geometry.centerX, -geometry.centerY);

  if (filterId === "glitch") {
    ctx.globalCompositeOperation = "screen";
    const sliceHeight = Math.max(3, geometry.height / 18);
    for (let y = -geometry.height / 2; y < geometry.height / 2; y += sliceHeight * 2) {
      const offset = Math.sin(now / 75 + y) * 9;
      ctx.fillStyle = "rgba(34,211,238,0.24)";
      ctx.fillRect(-geometry.width / 2 + offset, y, geometry.width, 2);
      ctx.fillStyle = "rgba(244,114,182,0.2)";
      ctx.fillRect(-geometry.width / 2 - offset, y + 2, geometry.width, 1);
    }
  }

  if (filterId === "sketch" || filterId === "thermal" || filterId === "cyberpunk") {
    ctx.globalCompositeOperation = "screen";
    ctx.strokeStyle = filterId === "thermal" ? "rgba(255,238,120,0.4)" : "rgba(255,255,255,0.2)";
    ctx.lineWidth = 1;
    for (let y = -geometry.height / 2; y < geometry.height / 2; y += quality === "low" ? 8 : 5) {
      ctx.beginPath();
      ctx.moveTo(-geometry.width / 2, y);
      ctx.lineTo(geometry.width / 2, y);
      ctx.stroke();
    }
  }
  ctx.restore();

  const pulse = 0.72 + Math.sin(now / 380) * 0.16;
  const accent = RETROLENS_FILTERS.find((filter) => filter.id === filterId)?.neon ?? "#00e5ff";
  ctx.save();
  ctx.translate(geometry.centerX, geometry.centerY);
  ctx.rotate(geometry.angle);
  ctx.globalCompositeOperation = "lighter";
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.strokeStyle = `${accent}${Math.round(pulse * 255).toString(16).padStart(2, "0")}`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, geometry.width / 2, geometry.height / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.setLineDash([18, 10]);
  ctx.lineDashOffset = -now / 35;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.stroke();
  ctx.setLineDash([]);

  if (filterId === "glitch" || filterId === "cyberpunk") {
    ctx.strokeStyle = filterId === "glitch" ? "rgba(244,114,182,0.75)" : "rgba(34,211,238,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, geometry.width / 2 + 7, geometry.height / 2 - 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const ringCount = 6;
  for (let index = 0; index < ringCount; index++) {
    const ringProgress = index / ringCount;
    const ringScale = 0.58 + ringProgress * 0.42;
    ctx.globalAlpha = 0.18 + ringProgress * 0.13;
    ctx.strokeStyle = index % 2 ? "rgba(34,211,238,0.8)" : accent;
    ctx.lineWidth = index === ringCount - 1 ? 1.5 : 1;
    ctx.setLineDash(index % 2 ? [4, 9] : [15, 7]);
    ctx.lineDashOffset = now / (index + 2) * (index % 2 ? 0.03 : -0.03);
    ctx.beginPath();
    ctx.ellipse(0, 0, geometry.width * ringScale / 2, geometry.height * ringScale / 2, Math.sin(now / 1700 + index) * 0.08, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (let index = 0; index < 18; index++) {
    const orbit = now / (900 + index * 50) + index * 0.8;
    const x = Math.cos(orbit) * geometry.width * (0.34 + (index % 4) * 0.035);
    const y = Math.sin(orbit * 1.35) * geometry.height * 0.34;
    ctx.globalAlpha = 0.22 + (index % 4) * 0.1;
    ctx.fillStyle = index % 3 === 0 ? "#ffffff" : accent;
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + (index % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawRetroLensPortal(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  filtered: HTMLCanvasElement,
  pixel: HTMLCanvasElement,
  geometry: PortalGeometry,
  filterId: RetroLensFilterId,
  mode: RetroLensMode,
  now: number,
  quality: RetroLensQuality,
  prepareFilter = true,
) {
  if (prepareFilter) prepareFilteredSource(source, filtered, pixel, filterId, quality);
  if (mode === "2d") {
    drawPortalSurface(ctx, source, filtered, geometry, filterId, now, quality);
    return;
  }

  drawPortalSurface(ctx, source, filtered, geometry, filterId, now, quality);
  ctx.save();
  ctx.translate(geometry.centerX, geometry.centerY);
  ctx.rotate(geometry.angle);
  ctx.globalCompositeOperation = "lighter";
  const accent = RETROLENS_FILTERS.find((filter) => filter.id === filterId)?.neon ?? "#00e5ff";
  for (let index = 0; index < 4; index++) {
    const scale = 1 + index * 0.08;
    ctx.globalAlpha = 0.22 - index * 0.035;
    ctx.strokeStyle = index % 2 ? "#ffffff" : accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12 + index * 4, 7 + index * 3]);
    ctx.lineDashOffset = now / (index + 1) * (index % 2 ? -0.04 : 0.04);
    ctx.beginPath();
    ctx.ellipse(0, 0, geometry.width * scale / 2, geometry.height * scale / 2, index * 0.04, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}