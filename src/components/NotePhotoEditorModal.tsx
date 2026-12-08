import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Check,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Highlighter,
  PenLine,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { NotesPalette } from './NotesEditor';
import {
  DEFAULT_IMAGE_TRANSFORM,
  FULL_CROP,
  buildCanvasFilterString,
  clampNormalizedCrop,
  clampNumber,
  computeOrientedDimensions,
  fitCropAspectRatio,
  formatDataUrlSize,
  loadImageElement,
  renderEditedImageToDataUrl,
  rotateClockwise,
  rotateCounterClockwise,
  type AnnotationPoint,
  type AnnotationStroke,
  type CropAspectPreset,
  type ImageEditTransform,
  type NormalizedCrop,
} from '../utils/noteImageEditor';

type EditorTab = 'crop' | 'adjust' | 'annotate';
type CropDragKind = 'move' | 'nw' | 'ne' | 'sw' | 'se';

const PEN_COLORS = [
  { label: 'Red', value: '#ef4444' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Green', value: '#10b981' },
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Violet', value: '#a855f7' },
  { label: 'Black', value: '#0f172a' },
  { label: 'White', value: '#ffffff' },
];

const WIDTH_PRESETS = [35, 60, 85, 100];

export function NotePhotoEditorModal({
  src,
  initialWidthPercent = 100,
  palette,
  onApply,
  onDelete,
  onClose,
}: {
  src: string;
  initialWidthPercent?: number;
  palette: NotesPalette;
  onApply: (result: { src: string; widthPercent: number }) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<EditorTab>('crop');
  const [transform, setTransform] = useState<ImageEditTransform>(() => ({
    ...DEFAULT_IMAGE_TRANSFORM,
    crop: { ...FULL_CROP },
  }));
  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
  const [widthPercent, setWidthPercent] = useState<number>(initialWidthPercent);
  const [aspectPreset, setAspectPreset] = useState<CropAspectPreset>('free');

  const [annotTool, setAnnotTool] = useState<'pen' | 'highlighter'>('pen');
  const [annotColor, setAnnotColor] = useState<string>('#ef4444');
  const [annotSize, setAnnotSize] = useState<number>(6);

  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayStageRef = useRef<HTMLDivElement | null>(null);

  const cropDragRef = useRef<{
    kind: CropDragKind;
    startX: number;
    startY: number;
    originCrop: NormalizedCrop;
  } | null>(null);
  const activeStrokeRef = useRef<AnnotationStroke | null>(null);

  useEffect(() => {
    let alive = true;
    setLoadError(null);
    loadImageElement(src)
      .then((loaded) => {
        if (alive) setImgEl(loaded);
      })
      .catch(() => {
        if (alive) setLoadError('Unable to load this photo for editing.');
      });
    return () => {
      alive = false;
    };
  }, [src]);

  const orientedSize = useMemo(() => {
    if (!imgEl) return { width: 800, height: 600 };
    return computeOrientedDimensions(
      imgEl.naturalWidth || imgEl.width,
      imgEl.naturalHeight || imgEl.height,
      transform.rotation
    );
  }, [imgEl, transform.rotation]);

  const croppedAspectRatio = useMemo(() => {
    const w = Math.max(1, orientedSize.width * transform.crop.width);
    const h = Math.max(1, orientedSize.height * transform.crop.height);
    return w / h;
  }, [orientedSize, transform.crop]);

  // Paint the live preview canvas.
  // In "crop" tab we show the full oriented image so crop handles sit over the full frame;
  // in "adjust" and "annotate" tabs we show the cropped frame with strokes so ink lines align 1:1.
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !imgEl) return;

    const natW = imgEl.naturalWidth || imgEl.width;
    const natH = imgEl.naturalHeight || imgEl.height;
    const oriented = computeOrientedDimensions(natW, natH, transform.rotation);

    const orientedCanvas = document.createElement('canvas');
    orientedCanvas.width = oriented.width;
    orientedCanvas.height = oriented.height;
    const oCtx = orientedCanvas.getContext('2d');
    if (!oCtx) return;

    oCtx.save();
    oCtx.filter = buildCanvasFilterString(transform);
    oCtx.translate(oriented.width / 2, oriented.height / 2);
    oCtx.rotate((transform.rotation * Math.PI) / 180);
    oCtx.scale(transform.flipH ? -1 : 1, transform.flipV ? -1 : 1);
    oCtx.drawImage(imgEl, -natW / 2, -natH / 2, natW, natH);
    oCtx.restore();

    const showFullOriented = tab === 'crop';
    const crop = clampNormalizedCrop(transform.crop);
    const sx = showFullOriented ? 0 : Math.round(crop.x * oriented.width);
    const sy = showFullOriented ? 0 : Math.round(crop.y * oriented.height);
    const sw = showFullOriented
      ? oriented.width
      : Math.max(1, Math.round(crop.width * oriented.width));
    const sh = showFullOriented
      ? oriented.height
      : Math.max(1, Math.round(crop.height * oriented.height));

    const maxPreviewDim = 960;
    const scale = Math.min(1, maxPreviewDim / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, outW, outH);
    ctx.drawImage(orientedCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

    // Draw annotations scaled to the visible frame
    const drawStrokes = (list: readonly AnnotationStroke[]) => {
      for (const stroke of list) {
        if (stroke.points.length === 0) continue;
        ctx.save();
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.36 : 1;

        const targetW = showFullOriented ? crop.width * outW : outW;
        const targetH = showFullOriented ? crop.height * outH : outH;
        const offsetX = showFullOriented ? crop.x * outW : 0;
        const offsetY = showFullOriented ? crop.y * outH : 0;
        const strokeWidth = Math.max(1.5, (stroke.size / 1000) * Math.max(targetW, targetH));
        ctx.lineWidth = strokeWidth;

        if (stroke.points.length === 1) {
          const p = stroke.points[0];
          ctx.beginPath();
          ctx.arc(
            offsetX + p.x * targetW,
            offsetY + p.y * targetH,
            strokeWidth / 2,
            0,
            Math.PI * 2
          );
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(
            offsetX + stroke.points[0].x * targetW,
            offsetY + stroke.points[0].y * targetH
          );
          for (let i = 1; i < stroke.points.length; i += 1) {
            ctx.lineTo(
              offsetX + stroke.points[i].x * targetW,
              offsetY + stroke.points[i].y * targetH
            );
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    drawStrokes(strokes);
  }, [imgEl, transform, strokes, tab]);

  const startCropDrag =
    (kind: CropDragKind) => (event: ReactPointerEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      cropDragRef.current = {
        kind,
        startX: event.clientX,
        startY: event.clientY,
        originCrop: { ...transform.crop },
      };
    };

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = cropDragRef.current;
      const stage = overlayStageRef.current;
      if (!drag || !stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dx = (event.clientX - drag.startX) / rect.width;
      const dy = (event.clientY - drag.startY) / rect.height;
      const orig = drag.originCrop;
      const minSpan = 0.08;

      let next = { ...orig };
      if (drag.kind === 'move') {
        next.x = clampNumber(orig.x + dx, 0, 1 - orig.width);
        next.y = clampNumber(orig.y + dy, 0, 1 - orig.height);
      } else {
        let left = orig.x;
        let top = orig.y;
        let right = orig.x + orig.width;
        let bottom = orig.y + orig.height;

        if (drag.kind === 'nw' || drag.kind === 'sw') {
          left = clampNumber(orig.x + dx, 0, right - minSpan);
        }
        if (drag.kind === 'ne' || drag.kind === 'se') {
          right = clampNumber(orig.x + orig.width + dx, left + minSpan, 1);
        }
        if (drag.kind === 'nw' || drag.kind === 'ne') {
          top = clampNumber(orig.y + dy, 0, bottom - minSpan);
        }
        if (drag.kind === 'sw' || drag.kind === 'se') {
          bottom = clampNumber(orig.y + orig.height + dy, top + minSpan, 1);
        }

        next = {
          x: left,
          y: top,
          width: right - left,
          height: bottom - top,
        };
      }

      setAspectPreset('free');
      setTransform((prev) => ({
        ...prev,
        crop: clampNormalizedCrop(next),
      }));
    };

    const onUp = () => {
      cropDragRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const toNormalizedPoint = (
    event: ReactPointerEvent<HTMLCanvasElement>
  ): AnnotationPoint | null => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: clampNumber((event.clientX - rect.left) / rect.width, 0, 1),
      y: clampNumber((event.clientY - rect.top) / rect.height, 0, 1),
    };
  };

  const handleCanvasPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (tab !== 'annotate') return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const pt = toNormalizedPoint(event);
    if (!pt) return;
    const stroke: AnnotationStroke = {
      tool: annotTool,
      color: annotColor,
      size: annotTool === 'highlighter' ? annotSize * 3.2 : annotSize,
      points: [pt],
    };
    activeStrokeRef.current = stroke;
    setStrokes((prev) => [...prev, stroke]);
  };

  const handleCanvasPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (tab !== 'annotate' || !activeStrokeRef.current) return;
    const pt = toNormalizedPoint(event);
    if (!pt) return;
    const active = activeStrokeRef.current;
    active.points = [...active.points, pt];
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      next[next.length - 1] = { ...active };
      return next;
    });
  };

  const handleCanvasPointerUp = () => {
    activeStrokeRef.current = null;
  };

  const applyAspectPreset = (preset: CropAspectPreset) => {
    setAspectPreset(preset);
    setTransform((prev) => ({
      ...prev,
      crop: fitCropAspectRatio(orientedSize.width, orientedSize.height, preset),
    }));
  };

  const handleResetAll = () => {
    setTransform({
      ...DEFAULT_IMAGE_TRANSFORM,
      crop: { ...FULL_CROP },
    });
    setStrokes([]);
    setAspectPreset('free');
    setWidthPercent(initialWidthPercent);
  };

  const handleSave = () => {
    if (!imgEl || saving) return;
    setSaving(true);
    try {
      const nextSrc = renderEditedImageToDataUrl(imgEl, transform, strokes, 1400);
      onApply({ src: nextSrc, widthPercent });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit note photo"
      data-testid="note-photo-editor-modal"
      className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.82)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border shadow-2xl flex flex-col max-h-[94vh] overflow-hidden"
        style={{ backgroundColor: palette.card, borderColor: palette.border }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
          style={{ borderColor: palette.border }}
        >
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate" style={{ color: palette.text }}>
              Edit Note Photo
            </h3>
            <p className="text-xs truncate" style={{ color: palette.muted }}>
              Crop, rotate, adjust contrast/invert, or mark up formulas before saving to your notes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo editor"
            className="p-1.5 rounded-lg cursor-pointer shrink-0"
            style={{ color: palette.muted }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b shrink-0"
          style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'crop', label: 'Crop & Rotate', icon: Crop },
                { id: 'adjust', label: 'Adjust & Filter', icon: SlidersHorizontal },
                { id: 'annotate', label: 'Draw & Highlight', icon: PenLine },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`photo-editor-tab-${id}`}
                  onClick={() => setTab(id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                  style={
                    active
                      ? { backgroundColor: palette.accent, color: palette.accentText }
                      : {
                          backgroundColor: palette.card,
                          color: palette.text,
                          border: `1px solid ${palette.border}`,
                        }
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold" style={{ color: palette.muted }}>
              Note width:
            </span>
            {WIDTH_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setWidthPercent(pct)}
                className="px-2 py-1 rounded-md text-[11px] font-mono font-bold cursor-pointer border"
                style={
                  widthPercent === pct
                    ? {
                        borderColor: palette.accent,
                        backgroundColor: `${palette.accent}22`,
                        color: palette.accent,
                      }
                    : {
                        borderColor: palette.border,
                        backgroundColor: palette.card,
                        color: palette.muted,
                      }
                }
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        {/* Main Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid lg:grid-cols-[minmax(0,1fr)_17rem] gap-4 items-start">
          {/* Canvas Preview Stage */}
          <div
            className="rounded-xl border p-3 flex flex-col items-center justify-center min-h-[280px] relative select-none"
            style={{
              borderColor: palette.border,
              backgroundColor: 'rgba(15, 23, 42, 0.86)',
            }}
          >
            {loadError ? (
              <p className="text-sm text-rose-400">{loadError}</p>
            ) : !imgEl ? (
              <p className="text-xs" style={{ color: palette.muted }}>
                Loading photo…
              </p>
            ) : (
              <div
                ref={overlayStageRef}
                className="relative inline-block max-w-full"
                style={{
                  aspectRatio:
                    tab === 'crop'
                      ? `${orientedSize.width} / ${orientedSize.height}`
                      : `${croppedAspectRatio}`,
                  maxHeight: '52vh',
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  data-testid="photo-editor-canvas"
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  className={`block max-w-full max-h-[52vh] rounded-lg shadow-lg ${
                    tab === 'annotate' ? 'cursor-crosshair touch-none' : ''
                  }`}
                />

                {tab === 'crop' && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg">
                    {/* Interactive crop box */}
                    <div
                      onPointerDown={startCropDrag('move')}
                      style={{
                        left: `${transform.crop.x * 100}%`,
                        top: `${transform.crop.y * 100}%`,
                        width: `${transform.crop.width * 100}%`,
                        height: `${transform.crop.height * 100}%`,
                        boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.56)',
                        border: `2px solid ${palette.accent}`,
                      }}
                      className="absolute pointer-events-auto cursor-move touch-none"
                    >
                      {/* Rule-of-thirds grid */}
                      <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-40">
                        <div className="border-r border-b border-white/60" />
                        <div className="border-r border-b border-white/60" />
                        <div className="border-b border-white/60" />
                        <div className="border-r border-b border-white/60" />
                        <div className="border-r border-b border-white/60" />
                        <div className="border-b border-white/60" />
                        <div className="border-r border-white/60" />
                        <div className="border-r border-white/60" />
                        <div />
                      </div>

                      {/* Corner resize handles */}
                      {(
                        [
                          { kind: 'nw', cls: '-top-2 -left-2 cursor-nwse-resize' },
                          { kind: 'ne', cls: '-top-2 -right-2 cursor-nesw-resize' },
                          { kind: 'sw', cls: '-bottom-2 -left-2 cursor-nesw-resize' },
                          { kind: 'se', cls: '-bottom-2 -right-2 cursor-nwse-resize' },
                        ] as const
                      ).map(({ kind, cls }) => (
                        <button
                          key={kind}
                          type="button"
                          aria-label={`Resize crop ${kind.toUpperCase()}`}
                          onPointerDown={startCropDrag(kind)}
                          className={`absolute w-4 h-4 rounded-full bg-white border-2 shadow ${cls}`}
                          style={{ borderColor: palette.accent }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <p className="mt-2 text-[11px]" style={{ color: '#e2e8f0' }}>
              {tab === 'crop'
                ? 'Drag the box or corners to crop'
                : tab === 'annotate'
                ? 'Draw directly on the photo to circle answers or highlight formulas'
                : 'Tune brightness, contrast, or invert dark screenshots'}
            </p>
          </div>

          {/* Controls Sidebar */}
          <div
            className="rounded-xl border p-3.5 space-y-4"
            style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
          >
            {tab === 'crop' && (
              <>
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
                    Rotate &amp; Flip
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="photo-rotate-left"
                      onClick={() =>
                        setTransform((prev) => ({
                          ...prev,
                          rotation: rotateCounterClockwise(prev.rotation),
                        }))
                      }
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{
                        borderColor: palette.border,
                        backgroundColor: palette.card,
                        color: palette.text,
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Rotate -90°
                    </button>
                    <button
                      type="button"
                      data-testid="photo-rotate-right"
                      onClick={() =>
                        setTransform((prev) => ({
                          ...prev,
                          rotation: rotateClockwise(prev.rotation),
                        }))
                      }
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{
                        borderColor: palette.border,
                        backgroundColor: palette.card,
                        color: palette.text,
                      }}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Rotate +90°
                    </button>
                    <button
                      type="button"
                      data-testid="photo-flip-h"
                      onClick={() =>
                        setTransform((prev) => ({ ...prev, flipH: !prev.flipH }))
                      }
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={
                        transform.flipH
                          ? {
                              borderColor: palette.accent,
                              backgroundColor: `${palette.accent}22`,
                              color: palette.accent,
                            }
                          : {
                              borderColor: palette.border,
                              backgroundColor: palette.card,
                              color: palette.text,
                            }
                      }
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      Flip H
                    </button>
                    <button
                      type="button"
                      data-testid="photo-flip-v"
                      onClick={() =>
                        setTransform((prev) => ({ ...prev, flipV: !prev.flipV }))
                      }
                      className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={
                        transform.flipV
                          ? {
                              borderColor: palette.accent,
                              backgroundColor: `${palette.accent}22`,
                              color: palette.accent,
                            }
                          : {
                              borderColor: palette.border,
                              backgroundColor: palette.card,
                              color: palette.text,
                            }
                      }
                    >
                      <FlipVertical2 className="w-3.5 h-3.5" />
                      Flip V
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
                    Crop Presets
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['free', '1:1', '4:3', '16:9'] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyAspectPreset(preset)}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                        style={
                          aspectPreset === preset
                            ? {
                                borderColor: palette.accent,
                                backgroundColor: `${palette.accent}22`,
                                color: palette.accent,
                              }
                            : {
                                borderColor: palette.border,
                                backgroundColor: palette.card,
                                color: palette.text,
                              }
                        }
                      >
                        {preset === 'free' ? 'Full / Free' : preset}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAspectPreset('free');
                      setTransform((prev) => ({ ...prev, crop: { ...FULL_CROP } }));
                    }}
                    className="w-full py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={{
                      borderColor: palette.border,
                      backgroundColor: palette.card,
                      color: palette.muted,
                    }}
                  >
                    Reset crop frame
                  </button>
                </div>
              </>
            )}

            {tab === 'adjust' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="note-img-brightness" className="font-semibold" style={{ color: palette.text }}>
                      Brightness
                    </label>
                    <span className="font-mono" style={{ color: palette.muted }}>
                      {transform.brightness}%
                    </span>
                  </div>
                  <input
                    id="note-img-brightness"
                    type="range"
                    min={50}
                    max={175}
                    value={transform.brightness}
                    onChange={(e) =>
                      setTransform((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="note-img-contrast" className="font-semibold" style={{ color: palette.text }}>
                      Contrast
                    </label>
                    <span className="font-mono" style={{ color: palette.muted }}>
                      {transform.contrast}%
                    </span>
                  </div>
                  <input
                    id="note-img-contrast"
                    type="range"
                    min={50}
                    max={200}
                    value={transform.contrast}
                    onChange={(e) =>
                      setTransform((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="photo-filter-grayscale"
                    onClick={() =>
                      setTransform((prev) => ({ ...prev, grayscale: !prev.grayscale }))
                    }
                    className="px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={
                      transform.grayscale
                        ? {
                            borderColor: palette.accent,
                            backgroundColor: `${palette.accent}22`,
                            color: palette.accent,
                          }
                        : {
                            borderColor: palette.border,
                            backgroundColor: palette.card,
                            color: palette.text,
                          }
                    }
                  >
                    B&amp;W / Scan
                  </button>
                  <button
                    type="button"
                    data-testid="photo-filter-invert"
                    onClick={() =>
                      setTransform((prev) => ({ ...prev, invert: !prev.invert }))
                    }
                    className="px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={
                      transform.invert
                        ? {
                            borderColor: palette.accent,
                            backgroundColor: `${palette.accent}22`,
                            color: palette.accent,
                          }
                        : {
                            borderColor: palette.border,
                            backgroundColor: palette.card,
                            color: palette.text,
                          }
                    }
                  >
                    Invert Colors
                  </button>
                </div>
              </div>
            )}

            {tab === 'annotate' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAnnotTool('pen')}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={
                      annotTool === 'pen'
                        ? {
                            borderColor: palette.accent,
                            backgroundColor: `${palette.accent}22`,
                            color: palette.accent,
                          }
                        : {
                            borderColor: palette.border,
                            backgroundColor: palette.card,
                            color: palette.text,
                          }
                    }
                  >
                    <PenLine className="w-3.5 h-3.5" />
                    Pen
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnnotTool('highlighter')}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={
                      annotTool === 'highlighter'
                        ? {
                            borderColor: palette.accent,
                            backgroundColor: `${palette.accent}22`,
                            color: palette.accent,
                          }
                        : {
                            borderColor: palette.border,
                            backgroundColor: palette.card,
                            color: palette.text,
                          }
                    }
                  >
                    <Highlighter className="w-3.5 h-3.5" />
                    Highlight
                  </button>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
                    Ink Color
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PEN_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        aria-label={`Ink color ${c.label}`}
                        onClick={() => setAnnotColor(c.value)}
                        className="w-7 h-7 rounded-full border-2 cursor-pointer transition-transform"
                        style={{
                          backgroundColor: c.value,
                          borderColor: annotColor === c.value ? palette.accent : palette.border,
                          transform: annotColor === c.value ? 'scale(1.12)' : 'scale(1)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: palette.text }}>
                      Stroke Size
                    </span>
                    <span className="font-mono" style={{ color: palette.muted }}>
                      {annotSize}px
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: 'Thin', val: 3 },
                      { label: 'Medium', val: 6 },
                      { label: 'Thick', val: 11 },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setAnnotSize(s.val)}
                        className="py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                        style={
                          annotSize === s.val
                            ? {
                                borderColor: palette.accent,
                                backgroundColor: `${palette.accent}22`,
                                color: palette.accent,
                              }
                            : {
                                borderColor: palette.border,
                                backgroundColor: palette.card,
                                color: palette.text,
                              }
                        }
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45"
                    style={{
                      borderColor: palette.border,
                      backgroundColor: palette.card,
                      color: palette.text,
                    }}
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes([])}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45"
                    style={{
                      borderColor: palette.border,
                      backgroundColor: palette.card,
                      color: palette.text,
                    }}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t text-[11px] space-y-1" style={{ borderColor: palette.border, color: palette.muted }}>
              <p>
                Output:{' '}
                <span className="font-mono">
                  {Math.round(orientedSize.width * transform.crop.width)} ×{' '}
                  {Math.round(orientedSize.height * transform.crop.height)} px
                </span>
              </p>
              <p>Original size: {formatDataUrlSize(src)}</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t shrink-0"
          style={{ borderColor: palette.border }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
              style={{ borderColor: palette.border, color: palette.muted }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset all
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer text-rose-400"
                style={{ borderColor: palette.border }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove photo
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer"
              style={{ borderColor: palette.border, color: palette.muted }}
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="photo-editor-apply"
              disabled={!imgEl || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: palette.accent, color: palette.accentText }}
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Applying…' : 'Apply changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
