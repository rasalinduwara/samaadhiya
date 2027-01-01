import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Brush,
  Check,
  Compass,
  Eraser,
  FilePlus2,
  FlipHorizontal2,
  FolderOpen,
  Redo2,
  Save,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { buildTransforms, applyTransform, type Point, type Transform2D } from '../engine/symmetry';
import { StrokeSmoother, isDot, smoothStroke, type QuadSegment } from '../engine/smoothing';
import {
  canvasToBlob,
  canvasToWallpaperBlob,
  downloadBlob,
  drawCornerSignature,
  printImage,
  readThemeColors,
  shareOrCopyImage,
} from '../engine/svgColoring';
import { ambientRain } from '../engine/audioEngine';
import { useEntitlements } from '../hooks/useEntitlements';
import {
  createDebounced,
  deleteNamedDrawing,
  idbGet,
  idbSet,
  loadDrawingList,
  loadNamedDrawingBlob,
  saveNamedDrawing,
  type SavedDrawingMeta,
} from '../store/persistence';
import { FOLD_OPTIONS, useStudioStore, type BrushStyle, type Folds } from '../store/useStudioStore';
import { DockDivider, DockGroup, FloatingDock, PaletteBar } from './FloatingDock';
import { IconButton, TopUtilityBar } from './TopUtilityBar';
import { BreathingRing } from './BreathingRing';
import { SeoHead } from './SeoHead';
import { buildStudioJsonLd } from '../constants/seo';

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
  style?: BrushStyle;
}

function drawSegments(
  ctx: CanvasRenderingContext2D,
  segments: readonly QuadSegment[],
  transforms: readonly Transform2D[],
  size: number,
  color: string,
  eraser: boolean,
  style: BrushStyle = 'smooth',
): void {
  if (!segments.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (eraser) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    ctx.lineWidth = size;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = size;
  }

  const passes: { widthMult: number; alpha: number; blur: number }[] =
    !eraser && style === 'watercolor'
      ? [
          { widthMult: 1.85, alpha: 0.22, blur: size * 0.9 },
          { widthMult: 1.25, alpha: 0.36, blur: size * 0.35 },
          { widthMult: 0.85, alpha: 0.55, blur: 0 },
        ]
      : [{ widthMult: 1, alpha: 1, blur: 0 }];

  for (const pass of passes) {
    ctx.save();
    ctx.lineWidth = size * pass.widthMult;
    ctx.globalAlpha = pass.alpha;
    if (pass.blur > 0) {
      ctx.shadowColor = color;
      ctx.shadowBlur = pass.blur;
    }
    for (const t of transforms) {
      ctx.beginPath();
      let hasPath = false;
      for (const seg of segments) {
        if (isDot(seg)) {
          const p = applyTransform(t, seg.from, CENTER);
          ctx.moveTo(p.x + (size * pass.widthMult) / 2, p.y);
          ctx.arc(p.x, p.y, (size * pass.widthMult) / 2, 0, Math.PI * 2);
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

function DrawingPreview({ id, title }: { id: string; title: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let objUrl: string | null = null;
    void loadNamedDrawingBlob(id).then((blob) => {
      if (!alive || !blob) return;
      objUrl = URL.createObjectURL(blob);
      setUrl(objUrl);
    });
    return () => {
      alive = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [id]);

  return (
    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-line bg-bg">
      {url ? <img src={url} alt={title} className="h-full w-full object-contain" /> : <div className="h-full w-full bg-surface-2" />}
    </div>
  );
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

  const navigate = useNavigate();
  const [brushMenuOpen, setBrushMenuOpen] = useState(false);
  const { isSanctuary } = useEntitlements();
  const [foldMenuOpen, setFoldMenuOpen] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Named drawing save / new canvas / gallery modal state
  const [activeDrawing, setActiveDrawing] = useState<{ id: string; title: string } | null>(null);
  const [savedDrawings, setSavedDrawings] = useState<SavedDrawingMeta[]>(() => loadDrawingList());
  const [dialogMode, setDialogMode] = useState<'save' | 'new-confirm' | 'library' | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);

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
  const brushStyle = useStudioStore((s) => s.brushStyle);
  const setBrushStyle = useStudioStore((s) => s.setBrushStyle);
  const guides = useStudioStore((s) => s.guides);
  const toggleGuides = useStudioStore((s) => s.toggleGuides);
  const eraser = useStudioStore((s) => s.eraser);
  const setEraser = useStudioStore((s) => s.setEraser);
  const breathing = useStudioStore((s) => s.breathing);
  const zen = useStudioStore((s) => s.zen);
  const setExportOptions = useStudioStore((s) => s.setExportOptions);

  // Set Freehand ambient music soundscape
  useEffect(() => {
    ambientRain.setScene('flow-harp', activeDrawing?.id ?? 'freehand');
  }, [activeDrawing?.id]);

  // Brief calm toast helper
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // ---- Auto-save working draft to IndexedDB ----------------------------------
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
        drawSegments(artCtx, segs, transforms, stroke.size, stroke.color, true, 'smooth');
      } else {
        liveCtx.setTransform(1, 0, 0, 1, 0, 0);
        liveCtx.clearRect(0, 0, size, size);
        liveCtx.setTransform(scale, 0, 0, scale, 0, 0);
        drawSegments(liveCtx, segs, transforms, stroke.size, stroke.color, false, stroke.style ?? 'smooth');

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

  // ---- Initialize canvases & restore saved draft -----------------------------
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

  // ---- Save, New Blank Canvas, Open Saved Drawing ----------------------------
  const resetToBlank = useCallback(() => {
    if (baseImageRef.current) {
      baseImageRef.current.close();
      baseImageRef.current = null;
    }
    pastRef.current = [];
    futureRef.current = [];
    clearedRef.current = true;
    setActiveDrawing(null);
    setIsDirty(false);
    replayAll();
    void persistCanvas(true);
    bump();
  }, [persistCanvas, replayAll]);

  const performSaveDrawing = useCallback(
    async (rawTitle: string): Promise<boolean> => {
      const art = artCanvasRef.current;
      if (!art) return false;
      const title = rawTitle.trim() || `Mandala ${savedDrawings.length + 1}`;
      const id = activeDrawing?.id ?? `draw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        const blob = await canvasToBlob(art);
        const s = useStudioStore.getState();
        const meta: SavedDrawingMeta = {
          id,
          title,
          updatedAt: Date.now(),
          folds: s.folds,
          mirror: s.mirror,
        };
        const updatedList = await saveNamedDrawing(meta, blob);
        setSavedDrawings(updatedList);
        setActiveDrawing({ id, title });
        setIsDirty(false);
        showToast(`Saved “${title}”`);
        return true;
      } catch {
        showToast('Could not save drawing');
        return false;
      }
    },
    [activeDrawing?.id, savedDrawings.length, showToast],
  );

  const openSaveDialog = () => {
    setNameInput(activeDrawing?.title ?? '');
    setDialogMode('save');
  };

  const handleNewCanvasClick = () => {
    if (!hasContent) {
      resetToBlank();
      return;
    }
    if (!isDirty && activeDrawing) {
      resetToBlank();
      showToast('Started a fresh canvas');
      return;
    }
    setNameInput(activeDrawing?.title ?? '');
    setDialogMode('new-confirm');
  };

  const openSavedDrawing = async (meta: SavedDrawingMeta) => {
    const blob = await loadNamedDrawingBlob(meta.id);
    if (!blob) return;
    try {
      const bmp = await createImageBitmap(blob);
      if (baseImageRef.current) baseImageRef.current.close();
      baseImageRef.current = bmp;
      pastRef.current = [];
      futureRef.current = [];
      clearedRef.current = false;
      setActiveDrawing({ id: meta.id, title: meta.title });
      setIsDirty(false);
      replayAll();
      void persistCanvas(false);
      setDialogMode(null);
      bump();
    } catch {
      showToast('Could not open drawing');
    }
  };

  const handleDeleteSaved = async (id: string) => {
    const next = await deleteNamedDrawing(id);
    setSavedDrawings(next);
    if (activeDrawing?.id === id) setActiveDrawing(null);
  };

  // ---- History actions -------------------------------------------------------
  const undo = useCallback(() => {
    const popped = pastRef.current.pop();
    if (!popped) return;
    futureRef.current.push(popped);
    replayAll();
    const empty = !(!clearedRef.current && baseImageRef.current) && pastRef.current.length === 0;
    setIsDirty(!empty);
    debouncedSaveRef.current(empty);
    bump();
  }, [replayAll]);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(next);
    replayAll();
    setIsDirty(true);
    debouncedSaveRef.current(false);
    bump();
  }, [replayAll]);

  const clearCanvas = useCallback(() => {
    if (!hasContent) return;
    pastRef.current = [];
    futureRef.current = [];
    clearedRef.current = true;
    setIsDirty(false);
    replayAll();
    debouncedSaveRef.current(true);
    bump();
  }, [hasContent, replayAll]);

  // ---- Keyboard shortcuts ----------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape' && dialogMode) {
        setDialogMode(null);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (hasContent) openSaveDialog();
      } else if (!mod && e.key.toLowerCase() === 'e') {
        const s = useStudioStore.getState();
        s.setEraser(!s.eraser);
      } else if (!mod && e.key.toLowerCase() === 'g') {
        useStudioStore.getState().toggleGuides();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, dialogMode, hasContent]);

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
    drawSegments(ctx, segs, activeTransformsRef.current, stroke.size, stroke.color, stroke.eraser, stroke.style ?? 'smooth');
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
      style: s.brushStyle,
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
        pastRef.current.shift();
      }
      futureRef.current = [];
      setHasContent(true);
      setIsDirty(true);
      debouncedSaveRef.current(false);
      bump();
    }

    activeStrokeRef.current = null;
    smootherRef.current = null;
  };

  // ---- Export ----------------------------------------------------------------
  useEffect(() => {
    const slug = activeDrawing
      ? `samaadhiya-${activeDrawing.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
      : 'samaadhiya-freehand';
    const composeExport = async (background: string, watermark = false): Promise<Blob> => {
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
      if (watermark) {
        const lightBg = background.toUpperCase() === '#FFFFFF' || background.toUpperCase() === '#F5F1E8';
        drawCornerSignature(ctx, size, lightBg);
      }
      return canvasToBlob(out);
    };

    setExportOptions([
      {
        id: 'share',
        label: 'Share / Copy image',
        hint: isSanctuary ? 'Clean · watermark-free' : 'With subtle samaadhiya.com mark',
        run: async () => {
          const blob = await composeExport(readThemeColors().background, !isSanctuary);
          const res = await shareOrCopyImage(blob, `${slug}.png`, activeDrawing?.title ?? 'Freehand Mandala');
          if (res === 'copied') showToast('Image copied to clipboard');
          else if (res === 'downloaded') showToast('Saved PNG image');
        },
      },
      {
        id: 'png',
        label: 'Download PNG',
        hint: isSanctuary ? 'High resolution · watermark-free' : 'High resolution · subtle corner mark',
        run: async () => downloadBlob(await composeExport(readThemeColors().background, !isSanctuary), `${slug}.png`),
      },
      {
        id: 'wallpaper-phone',
        label: isSanctuary ? 'Phone wallpaper (9:16)' : 'Phone wallpaper (9:16) · Sanctuary',
        hint: isSanctuary ? '1170 × 2532 · watermark-free 4K' : 'Unlock clean 4K wallpapers with Sanctuary',
        run: async () => {
          if (!isSanctuary) {
            navigate('/sanctuary');
            return false;
          }
          const art = artCanvasRef.current;
          if (!art) return;
          downloadBlob(
            await canvasToWallpaperBlob(art, 'phone', readThemeColors().background),
            `${slug}-phone-wallpaper.png`,
          );
        },
      },
      {
        id: 'wallpaper-desktop',
        label: isSanctuary ? 'Desktop wallpaper (16:9)' : 'Desktop wallpaper (16:9) · Sanctuary',
        hint: isSanctuary ? '2560 × 1440 · watermark-free 4K' : 'Unlock clean 4K wallpapers with Sanctuary',
        run: async () => {
          if (!isSanctuary) {
            navigate('/sanctuary');
            return false;
          }
          const art = artCanvasRef.current;
          if (!art) return;
          downloadBlob(
            await canvasToWallpaperBlob(art, 'desktop', readThemeColors().background),
            `${slug}-desktop-wallpaper.png`,
          );
        },
      },
      {
        id: 'print-png',
        label: 'Print-friendly PNG',
        hint: 'Your artwork on white paper',
        run: async () => downloadBlob(await composeExport('#FFFFFF'), `${slug}-print.png`),
      },
      {
        id: 'print',
        label: 'Print…',
        hint: 'Open the print dialog',
        run: async () => printImage(await composeExport('#FFFFFF'), `Samaadhiya — ${activeDrawing?.title ?? 'Freehand Mandala'}`),
      },
    ]);
    return () => setExportOptions([]);
  }, [setExportOptions, activeDrawing, isSanctuary, navigate]);

  const artSize = 'calc(min(100cqw, 100cqh) * 0.96)';
  const studioJsonLd = useMemo(() => buildStudioJsonLd(), []);

  return (
    <div className="fixed inset-0 overflow-hidden overscroll-none bg-bg">
      <SeoHead
        title="Free Online Radial Symmetry Studio — Samaadhiya"
        description="Draw your own symmetrical mandalas freely in a calm, ad-free browser canvas with 6 to 24 radial axes, kaleidoscope mirroring, smooth brushwork, and high-res PNG export."
        pathname="/studio"
        jsonLd={studioJsonLd}
      />
      <TopUtilityBar
        studio
        title={activeDrawing?.title ?? 'Freehand Studio'}
        subtitle={`${folds} folds${mirror ? ' · Mirror' : ''}`}
        soundscapeName="Creative Flow Harp & Wind"
      />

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

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
          <span className="glass fade-up flex items-center gap-2 rounded-full px-4 py-2 text-xs text-ink">
            <Check size={14} className="text-accent" />
            {toast}
          </span>
        </div>
      )}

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
                <div>
                  <span className="text-xs text-muted">Brush feel</span>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {(['smooth', 'watercolor'] as const).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setBrushStyle(style)}
                        className={`rounded-full px-3 py-1.5 text-xs capitalize transition-colors ${
                          brushStyle === style
                            ? 'bg-accent text-[#1A1918] font-medium'
                            : 'bg-surface-2 text-muted hover:text-ink'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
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

          <DockDivider />

          <IconButton label="Save drawing (Ctrl+S)" onClick={openSaveDialog} disabled={!hasContent}>
            <Save size={17} />
          </IconButton>
          <IconButton label="New blank canvas" onClick={handleNewCanvasClick}>
            <FilePlus2 size={18} />
          </IconButton>
          {savedDrawings.length > 0 && (
            <IconButton label={`Saved drawings (${savedDrawings.length})`} onClick={() => setDialogMode('library')}>
              <FolderOpen size={17} />
            </IconButton>
          )}
          <IconButton label="Clear canvas" onClick={clearCanvas} disabled={!hasContent}>
            <Trash2 size={17} />
          </IconButton>
        </DockGroup>
      </FloatingDock>

      {/* Save Drawing Modal */}
      {dialogMode === 'save' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onPointerDown={(e) => e.target === e.currentTarget && setDialogMode(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Save drawing"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await performSaveDrawing(nameInput)) setDialogMode(null);
            }}
            className="glass fade-up w-full max-w-sm rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-ink">Save Drawing</h2>
              <button
                type="button"
                onClick={() => setDialogMode(null)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">Give your mandala a name so you can revisit it anytime.</p>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g. Evening Lotus"
              maxLength={48}
              autoFocus
              className="mt-4 w-full rounded-2xl border border-line bg-bg px-4 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDialogMode(null)}
                className="rounded-full px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Blank Canvas Confirmation Modal (Save with name or Discard) */}
      {dialogMode === 'new-confirm' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onPointerDown={(e) => e.target === e.currentTarget && setDialogMode(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Start a new blank canvas"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await performSaveDrawing(nameInput)) {
                resetToBlank();
                setDialogMode(null);
              }
            }}
            className="glass fade-up w-full max-w-md rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-ink">Start a New Canvas?</h2>
              <button
                type="button"
                onClick={() => setDialogMode(null)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Would you like to save your current drawing with a name, or discard it before opening a fresh blank canvas?
            </p>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Name your drawing to save…"
              maxLength={48}
              autoFocus
              className="mt-4 w-full rounded-2xl border border-line bg-bg px-4 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDialogMode(null)}
                className="rounded-full px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetToBlank();
                  setDialogMode(null);
                  showToast('Started a fresh canvas');
                }}
                className="rounded-full border border-line px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                Discard &amp; New
              </button>
              <button
                type="submit"
                className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
              >
                Save &amp; New
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Saved Drawings Library Modal */}
      {dialogMode === 'library' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onPointerDown={(e) => e.target === e.currentTarget && setDialogMode(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Saved drawings"
        >
          <div className="glass fade-up flex max-h-[75vh] w-full max-w-md flex-col rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-ink">Saved Drawings</h2>
              <button
                type="button"
                onClick={() => setDialogMode(null)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-2 overflow-y-auto pr-1">
              {savedDrawings.length === 0 && <p className="py-6 text-center text-sm text-muted">No saved drawings yet.</p>}
              {savedDrawings.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center gap-3 rounded-2xl bg-surface-2/60 p-2.5 transition-colors hover:bg-surface-2"
                >
                  <button
                    type="button"
                    onClick={() => void openSavedDrawing(d)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <DrawingPreview id={d.id} title={d.title} />
                    <div className="min-w-0">
                      <p className="truncate font-serif text-lg leading-tight text-ink">{d.title}</p>
                      <p className="text-xs text-muted">
                        {d.folds} folds · {new Date(d.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSaved(d.id)}
                    aria-label={`Delete ${d.title}`}
                    title="Delete drawing"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-bg hover:text-accent"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
