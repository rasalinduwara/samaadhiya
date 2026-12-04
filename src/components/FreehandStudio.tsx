import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  Brush,
  Compass,
  Eraser,
  FlipHorizontal2,
  Redo2,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';
import { buildTransforms, applyTransform, type Point, type Transform2D } from '../engine/symmetry';
import { StrokeSmoother, isDot, smoothStroke, type QuadSegment } from '../engine/smoothing';
import { canvasToBlob, downloadBlob, printImage, readThemeColors } from '../engine/svgColoring';
import { createDebounced, idbGet, idbSet } from '../store/persistence';
import { FOLD_OPTIONS, useStudioStore, type Folds } from '../store/useStudioStore';
import { DockDivider, DockGroup, FloatingDock, PaletteBar } from './FloatingDock';
import { IconButton, TopUtilityBar } from './TopUtilityBar';
import { BreathingRing } from './BreathingRing';

const LOGICAL = 1000;
const CENTER: Point = { x: LOGICAL / 2, y: LOGICAL / 2 };
const HISTORY_LIMIT = 50;
const IDB_KEY = 'freehand_canvas';

interface StrokeRecord {
  points: Point[];
  color: string;
  size: number;
  opacity: number;
  folds: Folds;
  mirror: boolean;
  eraser: boolean;
}

function drawSegments(
  ctx: CanvasRenderingContext2D,
  segments: readonly QuadSegment[],
  transforms: readonly Transform2D[],
  size: number,
  color: string,
  eraser: boolean,
): void {
  if (!segments.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size;
  if (eraser) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
  }

  for (const t of transforms) {
    ctx.beginPath();
    let hasPath = false;
    for (const seg of segments) {
      if (isDot(seg)) {
        const p = applyTransform(t, seg.from, CENTER);
        ctx.moveTo(p.x + size / 2, p.y);
        ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
      } else {
        const a = applyTransform(t, seg.from, CENTER);
        const c = applyTransform(t, seg.ctrl, CENTER);
        const b = applyTransform(t, seg.to, CENTER);
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
        hasPath = true;
      }
    }
    if (hasPath) ctx.stroke();
  }
  ctx.restore();
}

function drawGuideLines(
  ctx: CanvasRenderingContext2D,
  backingSize: number,
  folds: number,
  mirror: boolean,
  lineColor: string,
): void {
  const scale = backingSize / LOGICAL;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, backingSize, backingSize);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const rMax = 480;
  ctx.save();
  ctx.strokeStyle = lineColor;

  // Concentric rings
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 1;
  for (const frac of [0.2, 0.4, 0.6, 0.8, 1]) {
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, rMax * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Primary radial axes
  ctx.globalAlpha = 0.18;
  for (let k = 0; k < folds; k++) {
    const a = (2 * Math.PI * k) / folds;
    ctx.beginPath();
    ctx.moveTo(CENTER.x, CENTER.y);
    ctx.lineTo(CENTER.x + Math.cos(a) * rMax, CENTER.y + Math.sin(a) * rMax);
    ctx.stroke();
  }

  // Secondary mirror bisectors
  if (mirror) {
    ctx.globalAlpha = 0.08;
    ctx.setLineDash([4, 6]);
    for (let k = 0; k < folds; k++) {
      const a = ((k + 0.5) * 2 * Math.PI) / folds;
      ctx.beginPath();
      ctx.moveTo(CENTER.x, CENTER.y);
      ctx.lineTo(CENTER.x + Math.cos(a) * rMax, CENTER.y + Math.sin(a) * rMax);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // Center dot
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = lineColor;
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function FreehandStudio() {
  const artCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement>(null);

  // Backing store pixel size (high-DPI capped for crispness + performance)
  const backingRef = useRef<number>(Math.min(2000, Math.max(1200, Math.round(1000 * (window.devicePixelRatio || 1)))));

  // Mutable drawing buffers (no React re-renders during pointer moves)
  const drawingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const smootherRef = useRef<StrokeSmoother | null>(null);
  const pendingSegsRef = useRef<QuadSegment[]>([]);
  const activeStrokeRef = useRef<StrokeRecord | null>(null);
  const activeTransformsRef = useRef<Transform2D[]>([]);
  const rafRef = useRef<number | null>(null);

  // History & restored base image
  const baseImageRef = useRef<ImageBitmap | null>(null);
  const pastRef = useRef<StrokeRecord[]>([]);
  const futureRef = useRef<StrokeRecord[]>([]);
  const clearedRef = useRef(false);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const [brushMenuOpen, setBrushMenuOpen] = useState(false);
  const [foldMenuOpen, setFoldMenuOpen] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const brushMenuRef = useRef<HTMLDivElement>(null);
  const foldMenuRef = useRef<HTMLDivElement>(null);

  const theme = useStudioStore((s) => s.theme);
  const folds = useStudioStore((s) => s.folds);
  const setFolds = useStudioStore((s) => s.setFolds);
  const mirror = useStudioStore((s) => s.mirror);
  const toggleMirror = useStudioStore((s) => s.toggleMirror);
  const brushSize = useStudioStore((s) => s.brushSize);
  const setBrushSize = useStudioStore((s) => s.setBrushSize);
  const brushOpacity = useStudioStore((s) => s.brushOpacity);
  const setBrushOpacity = useStudioStore((s) => s.setBrushOpacity);
  const guides = useStudioStore((s) => s.guides);
  const toggleGuides = useStudioStore((s) => s.toggleGuides);
  const eraser = useStudioStore((s) => s.eraser);
  const setEraser = useStudioStore((s) => s.setEraser);
  const breathing = useStudioStore((s) => s.breathing);
  const zen = useStudioStore((s) => s.zen);
  const setExportOptions = useStudioStore((s) => s.setExportOptions);

  // ---- Auto-save to IndexedDB ------------------------------------------------
  const persistCanvas = useCallback(async (empty: boolean) => {
    if (empty) {
      await idbSet(IDB_KEY, null);
      return;
    }
    const art = artCanvasRef.current;
    if (!art) return;
    try {
      const blob = await canvasToBlob(art);
      await idbSet(IDB_KEY, blob);
    } catch {
      /* ignore */
    }
  }, []);

  const debouncedSaveRef = useRef(createDebounced((empty: boolean) => void persistCanvas(empty), 500));

  useEffect(() => {
    const saver = debouncedSaveRef.current;
    const flush = () => saver.flush();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      saver.flush();
    };
  }, []);

  // ---- Replay helper (for Undo/Redo & initial restore) -----------------------
  const replayAll = useCallback(() => {
    const art = artCanvasRef.current;
    const live = liveCanvasRef.current;
    if (!art || !live) return;
    const size = backingRef.current;
    const scale = size / LOGICAL;
    const artCtx = art.getContext('2d');
    const liveCtx = live.getContext('2d');
    if (!artCtx || !liveCtx) return;

    artCtx.setTransform(1, 0, 0, 1, 0, 0);
    artCtx.clearRect(0, 0, size, size);

    if (baseImageRef.current && !clearedRef.current) {
      artCtx.drawImage(baseImageRef.current, 0, 0, size, size);
    }

    for (const stroke of pastRef.current) {
      const segs = smoothStroke(stroke.points, 0.4);
      const transforms = buildTransforms(stroke.folds, stroke.mirror);
      if (stroke.eraser) {
        artCtx.setTransform(scale, 0, 0, scale, 0, 0);
        drawSegments(artCtx, segs, transforms, stroke.size, stroke.color, true);
      } else {
        liveCtx.setTransform(1, 0, 0, 1, 0, 0);
        liveCtx.clearRect(0, 0, size, size);
        liveCtx.setTransform(scale, 0, 0, scale, 0, 0);
        drawSegments(liveCtx, segs, transforms, stroke.size, stroke.color, false);

        artCtx.save();
        artCtx.setTransform(1, 0, 0, 1, 0, 0);
        artCtx.globalAlpha = stroke.opacity;
        artCtx.drawImage(live, 0, 0);
        artCtx.restore();
      }
    }

    liveCtx.setTransform(1, 0, 0, 1, 0, 0);
    liveCtx.clearRect(0, 0, size, size);

    const any = (!clearedRef.current && baseImageRef.current !== null) || pastRef.current.length > 0;
    setHasContent(any);
  }, []);

  // ---- Initialize canvases & restore saved drawing ---------------------------
  useEffect(() => {
    const size = backingRef.current;
    for (const ref of [artCanvasRef, liveCanvasRef, guideCanvasRef]) {
      const c = ref.current;
      if (c) {
        c.width = size;
        c.height = size;
      }
    }

    let alive = true;
    idbGet(IDB_KEY).then(async (blob) => {
      if (!alive || !blob) return;
      try {
        const bmp = await createImageBitmap(blob);
        if (!alive) {
          bmp.close();
          return;
        }
        baseImageRef.current = bmp;
        replayAll();
      } catch {
        /* ignore corrupt blob */
      }
    });

    return () => {
      alive = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (baseImageRef.current) {
        baseImageRef.current.close();
        baseImageRef.current = null;
      }
    };
  }, [replayAll]);

  // ---- Draw symmetry guides --------------------------------------------------
  useEffect(() => {
    const guide = guideCanvasRef.current;
    if (!guide) return;
    const ctx = guide.getContext('2d');
    if (!ctx) return;
    const size = backingRef.current;
    if (!guides) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size, size);
      return;
    }
    const { line } = readThemeColors();
    drawGuideLines(ctx, size, folds, mirror, line);
  }, [folds, mirror, guides, theme]);

  // ---- Close popovers on outside click ---------------------------------------
  useEffect(() => {
    if (!brushMenuOpen && !foldMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (brushMenuOpen && brushMenuRef.current && !brushMenuRef.current.contains(target)) setBrushMenuOpen(false);
      if (foldMenuOpen && foldMenuRef.current && !foldMenuRef.current.contains(target)) setFoldMenuOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [brushMenuOpen, foldMenuOpen]);

  // ---- History actions -------------------------------------------------------
  const undo = useCallback(() => {
    const popped = pastRef.current.pop();
    if (!popped) return;
    futureRef.current.push(popped);
    replayAll();
    debouncedSaveRef.current(!(!clearedRef.current && baseImageRef.current) && pastRef.current.length === 0);
    bump();
  }, [replayAll]);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(next);
    replayAll();
    debouncedSaveRef.current(false);
    bump();
  }, [replayAll]);

  const clearCanvas = useCallback(() => {
    if (!hasContent) return;
    pastRef.current = [];
    futureRef.current = [];
    clearedRef.current = true;
    replayAll();
    debouncedSaveRef.current(true);
    bump();
  }, [hasContent, replayAll]);

  // ---- Keyboard shortcuts ----------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (!mod && e.key.toLowerCase() === 'e') {
        const s = useStudioStore.getState();
        s.setEraser(!s.eraser);
      } else if (!mod && e.key.toLowerCase() === 'g') {
        useStudioStore.getState().toggleGuides();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  // ---- Pointer drawing with rAF batching -------------------------------------
  const flushLive = useCallback(() => {
    rafRef.current = null;
    const stroke = activeStrokeRef.current;
    const segs = pendingSegsRef.current;
    if (!stroke || !segs.length) return;
    pendingSegsRef.current = [];

    const targetCanvas = stroke.eraser ? artCanvasRef.current : liveCanvasRef.current;
    if (!targetCanvas) return;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    const scale = backingRef.current / LOGICAL;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawSegments(ctx, segs, activeTransformsRef.current, stroke.size, stroke.color, stroke.eraser);
  }, []);

  const scheduleFlush = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(flushLive);
    }
  }, [flushLive]);

  const toLogicalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * LOGICAL,
      y: ((e.clientY - rect.top) / rect.height) * LOGICAL,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (drawingRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    pointerIdRef.current = e.pointerId;

    const s = useStudioStore.getState();
    const p = toLogicalPoint(e);
    const stroke: StrokeRecord = {
      points: [p],
      color: s.color,
      size: s.brushSize,
      opacity: s.brushOpacity,
      folds: s.folds,
      mirror: s.mirror,
      eraser: s.eraser,
    };
    activeStrokeRef.current = stroke;
    activeTransformsRef.current = buildTransforms(stroke.folds, stroke.mirror);
    smootherRef.current = new StrokeSmoother(0.4);
    pendingSegsRef.current = [];

    const firstSeg = smootherRef.current.push(p);
    if (firstSeg) {
      pendingSegsRef.current.push(firstSeg);
      scheduleFlush();
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || pointerIdRef.current !== e.pointerId) return;
    const stroke = activeStrokeRef.current;
    const smoother = smootherRef.current;
    if (!stroke || !smoother) return;

    const events = e.nativeEvent.getCoalescedEvents ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
    const rect = e.currentTarget.getBoundingClientRect();
    for (const ev of events) {
      const p: Point = {
        x: ((ev.clientX - rect.left) / rect.width) * LOGICAL,
        y: ((ev.clientY - rect.top) / rect.height) * LOGICAL,
      };
      stroke.points.push(p);
      const seg = smoother.push(p);
      if (seg) pendingSegsRef.current.push(seg);
    }
    if (pendingSegsRef.current.length) scheduleFlush();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || pointerIdRef.current !== e.pointerId) return;
    drawingRef.current = false;
    pointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const stroke = activeStrokeRef.current;
    const smoother = smootherRef.current;
    if (stroke && smoother) {
      const lastPt = stroke.points[stroke.points.length - 1];
      const tail = smoother.end(lastPt);
      if (tail) pendingSegsRef.current.push(tail);
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    flushLive();

    // Composite live layer onto committed art layer
    if (stroke && !stroke.eraser) {
      const art = artCanvasRef.current;
      const live = liveCanvasRef.current;
      if (art && live) {
        const artCtx = art.getContext('2d');
        const liveCtx = live.getContext('2d');
        if (artCtx && liveCtx) {
          artCtx.save();
          artCtx.setTransform(1, 0, 0, 1, 0, 0);
          artCtx.globalAlpha = stroke.opacity;
          artCtx.drawImage(live, 0, 0);
          artCtx.restore();
          liveCtx.setTransform(1, 0, 0, 1, 0, 0);
          liveCtx.clearRect(0, 0, backingRef.current, backingRef.current);
        }
      }
    }

    if (stroke) {
      pastRef.current.push(stroke);
      if (pastRef.current.length > HISTORY_LIMIT) {
        // Bake oldest overflow stroke into baseImage if needed, or cap at HISTORY_LIMIT
        pastRef.current.shift();
      }
      futureRef.current = [];
      setHasContent(true);
      debouncedSaveRef.current(false);
      bump();
    }

    activeStrokeRef.current = null;
    smootherRef.current = null;
  };

  // ---- Export ----------------------------------------------------------------
  useEffect(() => {
    const composeExport = async (background: string): Promise<Blob> => {
      const art = artCanvasRef.current;
      if (!art) throw new Error('Canvas unavailable');
      const size = art.width;
      const out = document.createElement('canvas');
      out.width = size;
      out.height = size;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Canvas unsupported');
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(art, 0, 0);
      return canvasToBlob(out);
    };

    setExportOptions([
      {
        id: 'png',
        label: 'Download PNG',
        hint: 'High resolution · current theme',
        run: async () => downloadBlob(await composeExport(readThemeColors().background), 'samaadhiya-freehand.png'),
      },
      {
        id: 'print-png',
        label: 'Print-friendly PNG',
        hint: 'Your artwork on white paper',
        run: async () => downloadBlob(await composeExport('#FFFFFF'), 'samaadhiya-freehand-print.png'),
      },
      {
        id: 'print',
        label: 'Print…',
        hint: 'Open the print dialog',
        run: async () => printImage(await composeExport('#FFFFFF'), 'Samaadhiya — Freehand Mandala'),
      },
    ]);
    return () => setExportOptions([]);
  }, [setExportOptions]);

  const artSize = 'calc(min(100cqw, 100cqh) * 0.96)';

  return (
    <div className="fixed inset-0 overflow-hidden overscroll-none bg-bg">
      <TopUtilityBar studio title="Freehand Studio" subtitle={`${folds} folds${mirror ? ' · Mirror' : ''}`} />

      <main
        className={`absolute inset-0 transition-[padding] duration-500 ${zen ? 'p-2' : 'pb-40 pt-16 sm:pb-24 sm:pt-[4.5rem]'}`}
        aria-label="Freehand radial symmetry canvas"
      >
        <div className="relative flex h-full w-full items-center justify-center" style={{ containerType: 'size' }}>
          {breathing && <BreathingRing size="calc(min(100cqw, 100cqh) * 1.02)" />}

          <div
            className="relative overflow-hidden rounded-full shadow-[var(--shadow)]"
            style={{
              width: artSize,
              height: artSize,
              background: 'var(--canvas-bg)',
              boxShadow: 'inset 0 0 0 1px var(--border), var(--shadow)',
            }}
          >
            {/* Guide layer */}
            <canvas
              ref={guideCanvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            />
            {/* Committed strokes */}
            <canvas ref={artCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
            {/* Active stroke (handles uniform opacity & captures pointer input) */}
            <canvas
              ref={liveCanvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className="absolute inset-0 h-full w-full touch-none"
              style={{
                opacity: eraser ? 1 : brushOpacity,
                cursor: eraser ? 'cell' : 'crosshair',
              }}
            />
          </div>
        </div>
      </main>

      <FloatingDock>
        <PaletteBar dimmed={eraser} />
        <DockDivider />

        <DockGroup>
          <IconButton label="Brush" active={!eraser} onClick={() => setEraser(false)}>
            <Brush size={18} />
          </IconButton>
          <IconButton label="Eraser (E)" active={eraser} onClick={() => setEraser(true)}>
            <Eraser size={18} />
          </IconButton>

          {/* Brush size & opacity popover */}
          <div ref={brushMenuRef} className="relative">
            <IconButton label="Brush size & opacity" active={brushMenuOpen} onClick={() => setBrushMenuOpen((o) => !o)}>
              <SlidersHorizontal size={17} />
            </IconButton>
            {brushMenuOpen && (
              <div className="glass fade-up absolute bottom-14 left-1/2 z-40 w-56 -translate-x-1/2 space-y-4 rounded-2xl p-4">
                <label className="block">
                  <span className="flex justify-between text-xs text-muted">
                    <span>Size</span>
                    <span className="tabular-nums text-ink">{brushSize}px</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={28}
                    step={1}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="calm-range mt-2 w-full"
                  />
                </label>
                <label className="block">
                  <span className="flex justify-between text-xs text-muted">
                    <span>Opacity</span>
                    <span className="tabular-nums text-ink">{Math.round(brushOpacity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={brushOpacity}
                    onChange={(e) => setBrushOpacity(Number(e.target.value))}
                    className="calm-range mt-2 w-full"
                  />
                </label>
              </div>
            )}
          </div>

          <DockDivider />

          {/* Symmetry folds selector */}
          <div ref={foldMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setFoldMenuOpen((o) => !o)}
              aria-label={`Symmetry folds: ${folds}`}
              title="Symmetry folds"
              className={`flex h-10 min-w-10 items-center justify-center rounded-full px-2.5 text-xs font-medium tabular-nums transition-colors ${
                foldMenuOpen ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink'
              }`}
            >
              {folds}×
            </button>
            {foldMenuOpen && (
              <div className="glass fade-up absolute bottom-14 left-1/2 z-40 flex -translate-x-1/2 gap-1 rounded-full p-1.5">
                {FOLD_OPTIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setFolds(f);
                      setFoldMenuOpen(false);
                    }}
                    className={`h-9 w-9 rounded-full text-xs font-medium tabular-nums transition-colors ${
                      folds === f ? 'bg-accent text-[#1A1918]' : 'text-muted hover:bg-surface-2 hover:text-ink'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>

          <IconButton label="Kaleidoscope mirror" active={mirror} onClick={toggleMirror}>
            <FlipHorizontal2 size={18} />
          </IconButton>
          <IconButton label="Toggle guides (G)" active={guides} onClick={toggleGuides}>
            <Compass size={18} />
          </IconButton>

          <DockDivider />

          <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={pastRef.current.length === 0}>
            <Undo2 size={18} />
          </IconButton>
          <IconButton label="Redo (Ctrl+Y)" onClick={redo} disabled={futureRef.current.length === 0}>
            <Redo2 size={18} />
          </IconButton>
          <IconButton label="Clear canvas" onClick={clearCanvas} disabled={!hasContent}>
            <Trash2 size={17} />
          </IconButton>
        </DockGroup>
      </FloatingDock>
    </div>
  );
}
