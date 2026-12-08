export type RotationDegrees = 0 | 90 | 180 | 270;

export interface NormalizedCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageEditTransform {
  rotation: RotationDegrees;
  flipH: boolean;
  flipV: boolean;
  brightness: number;
  contrast: number;
  grayscale: boolean;
  invert: boolean;
  crop: NormalizedCrop;
}

export interface AnnotationPoint {
  x: number;
  y: number;
}

export interface AnnotationStroke {
  tool: 'pen' | 'highlighter';
  color: string;
  size: number;
  points: AnnotationPoint[];
}

export type CropAspectPreset = 'free' | '1:1' | '4:3' | '16:9';

export const FULL_CROP: NormalizedCrop = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

export const DEFAULT_IMAGE_TRANSFORM: ImageEditTransform = {
  rotation: 0,
  flipH: false,
  flipV: false,
  brightness: 100,
  contrast: 100,
  grayscale: false,
  invert: false,
  crop: { ...FULL_CROP },
};

const MIN_CROP_SPAN = 0.08;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function rotateClockwise(rotation: RotationDegrees): RotationDegrees {
  return (((rotation + 90) % 360) as RotationDegrees);
}

export function rotateCounterClockwise(rotation: RotationDegrees): RotationDegrees {
  return (((rotation + 270) % 360) as RotationDegrees);
}

export function computeOrientedDimensions(
  width: number,
  height: number,
  rotation: RotationDegrees
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  if (rotation === 90 || rotation === 270) {
    return { width: safeH, height: safeW };
  }
  return { width: safeW, height: safeH };
}

export function clampNormalizedCrop(crop: NormalizedCrop): NormalizedCrop {
  const width = clampNumber(crop.width, MIN_CROP_SPAN, 1);
  const height = clampNumber(crop.height, MIN_CROP_SPAN, 1);
  const x = clampNumber(crop.x, 0, Math.max(0, 1 - width));
  const y = clampNumber(crop.y, 0, Math.max(0, 1 - height));
  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    width: Number(Math.min(width, 1 - x).toFixed(4)),
    height: Number(Math.min(height, 1 - y).toFixed(4)),
  };
}

export function fitCropAspectRatio(
  orientedWidth: number,
  orientedHeight: number,
  preset: CropAspectPreset
): NormalizedCrop {
  if (preset === 'free' || orientedWidth <= 0 || orientedHeight <= 0) {
    return { ...FULL_CROP };
  }
  const targetAspect =
    preset === '1:1' ? 1 : preset === '4:3' ? 4 / 3 : 16 / 9;
  const currentAspect = orientedWidth / orientedHeight;

  let width = 1;
  let height = 1;
  if (currentAspect > targetAspect) {
    width = targetAspect / currentAspect;
    height = 1;
  } else {
    width = 1;
    height = currentAspect / targetAspect;
  }

  return clampNormalizedCrop({
    x: (1 - width) / 2,
    y: (1 - height) / 2,
    width,
    height,
  });
}

export function buildCanvasFilterString(transform: Pick<
  ImageEditTransform,
  'brightness' | 'contrast' | 'grayscale' | 'invert'
>): string {
  const parts: string[] = [];
  const brightness = clampNumber(transform.brightness, 40, 200);
  const contrast = clampNumber(transform.contrast, 40, 220);
  if (brightness !== 100) parts.push(`brightness(${brightness}%)`);
  if (contrast !== 100) parts.push(`contrast(${contrast}%)`);
  if (transform.grayscale) parts.push('grayscale(100%)');
  if (transform.invert) parts.push('invert(100%)');
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function isFullCrop(crop: NormalizedCrop): boolean {
  return (
    Math.abs(crop.x) < 0.002 &&
    Math.abs(crop.y) < 0.002 &&
    Math.abs(crop.width - 1) < 0.002 &&
    Math.abs(crop.height - 1) < 0.002
  );
}

export function isDefaultImageEdit(
  transform: ImageEditTransform,
  strokes: readonly AnnotationStroke[]
): boolean {
  return (
    transform.rotation === 0 &&
    !transform.flipH &&
    !transform.flipV &&
    transform.brightness === 100 &&
    transform.contrast === 100 &&
    !transform.grayscale &&
    !transform.invert &&
    isFullCrop(transform.crop) &&
    strokes.length === 0
  );
}

export function formatDataUrlSize(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return '0 KB';
  const base64Len = dataUrl.length - idx - 1;
  const approxBytes = Math.max(0, Math.round((base64Len * 3) / 4));
  if (approxBytes < 1024) return `${approxBytes} B`;
  const kb = approxBytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = src;
  });
}

export function encodeCanvasSmart(canvas: HTMLCanvasElement): string {
  const webp = canvas.toDataURL('image/webp', 0.88);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/png');
}

export async function fileToOptimizedDataUrl(
  blob: Blob,
  maxDimension = 1400
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read pasted image'));
    reader.readAsDataURL(blob);
  });

  if (typeof document === 'undefined' || !rawDataUrl.startsWith('data:image/')) {
    return rawDataUrl;
  }

  try {
    const img = await loadImageElement(rawDataUrl);
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return rawDataUrl;

    const scale = Math.min(1, maxDimension / Math.max(natW, natH));
    const outW = Math.max(1, Math.round(natW * scale));
    const outH = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;
    ctx.drawImage(img, 0, 0, outW, outH);

    const encoded = encodeCanvasSmart(canvas);
    return encoded.length < rawDataUrl.length || scale < 1 ? encoded : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

export function renderEditedImageToDataUrl(
  img: HTMLImageElement,
  transform: ImageEditTransform,
  strokes: readonly AnnotationStroke[],
  maxDimension = 1400
): string {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const oriented = computeOrientedDimensions(natW, natH, transform.rotation);

  // 1. Render full oriented + filtered image
  const orientedCanvas = document.createElement('canvas');
  orientedCanvas.width = oriented.width;
  orientedCanvas.height = oriented.height;
  const oCtx = orientedCanvas.getContext('2d');
  if (!oCtx) {
    throw new Error('Canvas 2D context unavailable');
  }

  oCtx.save();
  oCtx.filter = buildCanvasFilterString(transform);
  oCtx.translate(oriented.width / 2, oriented.height / 2);
  oCtx.rotate((transform.rotation * Math.PI) / 180);
  oCtx.scale(transform.flipH ? -1 : 1, transform.flipV ? -1 : 1);
  oCtx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
  oCtx.restore();

  // 2. Crop and scale to maxDimension
  const crop = clampNormalizedCrop(transform.crop);
  const sx = Math.round(crop.x * oriented.width);
  const sy = Math.round(crop.y * oriented.height);
  const sw = Math.max(1, Math.round(crop.width * oriented.width));
  const sh = Math.max(1, Math.round(crop.height * oriented.height));

  const scale = Math.min(1, maxDimension / Math.max(sw, sh));
  const outW = Math.max(1, Math.round(sw * scale));
  const outH = Math.max(1, Math.round(sh * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Canvas 2D output context unavailable');
  }

  outCtx.drawImage(orientedCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

  // 3. Draw freehand pen / highlighter annotations over cropped image
  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    outCtx.save();
    outCtx.strokeStyle = stroke.color;
    outCtx.fillStyle = stroke.color;
    outCtx.lineCap = 'round';
    outCtx.lineJoin = 'round';
    outCtx.globalAlpha = stroke.tool === 'highlighter' ? 0.36 : 1;
    const strokeWidth = Math.max(1.5, (stroke.size / 1000) * Math.max(outW, outH));
    outCtx.lineWidth = strokeWidth;

    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      outCtx.beginPath();
      outCtx.arc(p.x * outW, p.y * outH, strokeWidth / 2, 0, Math.PI * 2);
      outCtx.fill();
    } else {
      outCtx.beginPath();
      outCtx.moveTo(stroke.points[0].x * outW, stroke.points[0].y * outH);
      for (let i = 1; i < stroke.points.length; i += 1) {
        outCtx.lineTo(stroke.points[i].x * outW, stroke.points[i].y * outH);
      }
      outCtx.stroke();
    }
    outCtx.restore();
  }

  return encodeCanvasSmart(outCanvas);
}
