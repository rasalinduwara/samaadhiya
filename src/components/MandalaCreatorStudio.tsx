import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import {
  Check,
  CircleDot,
  Dices,
  Eraser,
  Flower2,
  FolderOpen,
  Maximize,
  PaintBucket,
  Pipette,
  Redo2,
  Save,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FillState } from '../types';
import {
  DETAIL_LABELS,
  MOTIF_LABELS,
  SYMMETRY_CHOICES,
  generateCustomMandala,
  type GeneratorDetail,
  type GeneratorMotif,
  type GeneratorParams,
} from '../engine/mandalaGenerator';
import {
  PRINT_COLORS,
  buildStaticSvg,
  downloadBlob,
  parseArtworkSvg,
  printImage,
  readThemeColors,
  shareOrCopyImage,
  svgToObjectUrl,
  svgToPng,
  svgToWallpaperPng,
  type ParsedArtwork,
} from '../engine/svgColoring';
import {
  deleteSavedCustomMandala,
  loadSavedCustomMandalas,
  saveCustomMandalaItem,
  type SavedCustomMandala,
} from '../store/persistence';
import { ambientRain } from '../engine/audioEngine';
import { useStudioStore } from '../store/useStudioStore';
import { DockDivider, DockGroup, FloatingDock, PaletteBar } from './FloatingDock';
import { IconButton, TopUtilityBar } from './TopUtilityBar';
import { BreathingRing } from './BreathingRing';
import { DEFAULT_OG_IMAGE, SITE_URL, SeoHead } from './SeoHead';
import { FREE_CUSTOM_SAVE_LIMIT, useEntitlements } from '../hooks/useEntitlements';

const STORAGE_KEY = 'samaadhiya_custom_mandala_v1';
const HISTORY_LIMIT = 50;
const TAP_THRESHOLD = 6;
const EXPORT_SIZE = 2400;

interface SavedCustomState {
  params: GeneratorParams;
  fills: FillState;
  activeId?: string | null;
  activeTitle?: string | null;
}

function CustomMandalaThumb({ item }: { item: SavedCustomMandala }) {
  const theme = useStudioStore((s) => s.theme);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const gen = generateCustomMandala(item.params);
    const colors = { ...readThemeColors(), background: 'transparent' };
    const staticSvg = buildStaticSvg(gen.svg, item.fills, colors, { size: 320, padding: 12 });
    const objUrl = svgToObjectUrl(staticSvg);
    setUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [item.params, item.fills, theme]);

  if (!url) return <div className="h-full w-full rounded-full bg-surface-2" />;
  return <img src={url} alt={item.title} className="h-full w-full object-contain" draggable={false} />;
}

const DEFAULT_PARAMS: GeneratorParams = {
  symmetry: 12,
  detail: 2,
  motif: 'lotus',
  seed: 108,
};

function loadCustomState(): SavedCustomState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { params: DEFAULT_PARAMS, fills: {}, activeId: null, activeTitle: null };
    const parsed = JSON.parse(raw) as Partial<SavedCustomState>;
    if (parsed && parsed.params && typeof parsed.params.symmetry === 'number') {
      return {
        params: parsed.params,
        fills: parsed.fills ?? {},
        activeId: parsed.activeId ?? null,
        activeTitle: parsed.activeTitle ?? null,
      };
    }
  } catch {
    /* ignore */
  }
  return { params: DEFAULT_PARAMS, fills: {}, activeId: null, activeTitle: null };
}

export function MandalaCreatorStudio() {
  const initial = useMemo(() => loadCustomState(), []);
  const [params, setParams] = useState<GeneratorParams>(initial.params);
  const [fills, setFills] = useState<FillState>(initial.fills);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(initial.activeId ?? null);
  const [activeSavedTitle, setActiveSavedTitle] = useState<string | null>(initial.activeTitle ?? null);
  const [savedList, setSavedList] = useState<SavedCustomMandala[]>(() => loadSavedCustomMandalas());
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const navigate = useNavigate();
  const [controlsOpen, setControlsOpen] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const { isSanctuary } = useEntitlements();

  const generated = useMemo(() => generateCustomMandala(params), [params]);

  const hostRef = useRef<HTMLDivElement>(null);
  const parsedRef = useRef<ParsedArtwork | null>(null);
  const appliedRef = useRef<FillState>({});
  const zoomRef = useRef<ReactZoomPanPinchRef>(null);
  const controlsRef = useRef<HTMLDivElement>(null);

  const fillsRef = useRef(fills);
  const pastRef = useRef<FillState[]>([]);
  const futureRef = useRef<FillState[]>([]);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const tool = useStudioStore((s) => s.tool);
  const setTool = useStudioStore((s) => s.setTool);
  const fillScope = useStudioStore((s) => s.fillScope);
  const setFillScope = useStudioStore((s) => s.setFillScope);
  const breathing = useStudioStore((s) => s.breathing);
  const zen = useStudioStore((s) => s.zen);
  const setExportOptions = useStudioStore((s) => s.setExportOptions);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  }, []);

  useEffect(() => {
    ambientRain.setScene('sacred-drone', `custom-${params.motif}-${params.seed}`);
  }, [params.motif, params.seed]);

  // Persist active working mandala + keep active saved item synced when coloring
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ params, fills, activeId: activeSavedId, activeTitle: activeSavedTitle }),
      );
    } catch {
      /* ignore quota errors */
    }
    if (activeSavedId && activeSavedTitle) {
      setSavedList(
        saveCustomMandalaItem({
          id: activeSavedId,
          title: activeSavedTitle,
          params,
          fills,
          regionCount: generated.regionCount,
          updatedAt: Date.now(),
        }),
      );
    }
  }, [params, fills, activeSavedId, activeSavedTitle, generated.regionCount]);

  // Close controls popover on outside click
  useEffect(() => {
    if (!controlsOpen) return;
    const onDown = (e: PointerEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setControlsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [controlsOpen]);

  // Mount generated SVG into live DOM
  useLayoutEffect(() => {
    if (!hostRef.current) return;
    const parsed = parseArtworkSvg(generated.svg);
    const label = `Custom ${params.symmetry}-fold ${DETAIL_LABELS[params.detail]} ${MOTIF_LABELS[params.motif]} mandala`;
    parsed.svg.setAttribute('role', 'img');
    parsed.svg.setAttribute('aria-label', label);
    hostRef.current.replaceChildren(parsed.svg);
    parsedRef.current = parsed;
    appliedRef.current = {};
  }, [generated.svg, params.symmetry, params.detail, params.motif]);

  // Apply fills to live SVG regions
  useLayoutEffect(() => {
    const parsed = parsedRef.current;
    if (!parsed) return;
    const prev = appliedRef.current;
    for (const id in prev) {
      if (!(id in fills)) {
        const el = parsed.regions.get(id);
        if (el) el.style.fill = '';
      }
    }
    for (const id in fills) {
      if (prev[id] !== fills[id]) {
        const el = parsed.regions.get(id);
        if (el) el.style.fill = fills[id]!;
      }
    }
    appliedRef.current = fills;
    fillsRef.current = fills;
  }, [fills, generated.svg]);

  const updateParams = (patch: Partial<GeneratorParams>) => {
    setParams((p) => ({ ...p, ...patch }));
    setActiveSavedId(null);
    setActiveSavedTitle(null);
    pastRef.current = [];
    futureRef.current = [];
    fillsRef.current = {};
    setFills({});
    zoomRef.current?.resetTransform();
    bump();
  };

  const openSaveDialog = useCallback(() => {
    const defaultName =
      activeSavedTitle ?? `${MOTIF_LABELS[params.motif].split(' ')[0]} ${params.symmetry}-Fold`;
    setTitleInput(defaultName);
    setControlsOpen(false);
    setLibraryOpen(false);
    setSaveDialogOpen(true);
  }, [activeSavedTitle, params.motif, params.symmetry]);

  const atFreeSaveLimit = !isSanctuary && savedList.length >= FREE_CUSTOM_SAVE_LIMIT;

  const confirmSave = (saveAsNew = false) => {
    const creatingNew = saveAsNew || !activeSavedId;
    if (creatingNew && atFreeSaveLimit) {
      setSaveDialogOpen(false);
      navigate('/sanctuary');
      return;
    }
    const cleanTitle = titleInput.trim() || `${MOTIF_LABELS[params.motif].split(' ')[0]} ${params.symmetry}-Fold`;
    const id = !saveAsNew && activeSavedId ? activeSavedId : `cm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const next = saveCustomMandalaItem({
      id,
      title: cleanTitle,
      params,
      fills: fillsRef.current,
      regionCount: generated.regionCount,
      updatedAt: Date.now(),
    });
    setSavedList(next);
    setActiveSavedId(id);
    setActiveSavedTitle(cleanTitle);
    setSaveDialogOpen(false);
    showToast(`Saved “${cleanTitle}”`);
  };

  const openSavedItem = (item: SavedCustomMandala) => {
    setParams(item.params);
    pastRef.current = [];
    futureRef.current = [];
    fillsRef.current = item.fills;
    setFills(item.fills);
    setActiveSavedId(item.id);
    setActiveSavedTitle(item.title);
    setLibraryOpen(false);
    setControlsOpen(false);
    zoomRef.current?.resetTransform();
    bump();
    showToast(`Opened “${item.title}”`);
  };

  const removeSavedItem = (id: string) => {
    const next = deleteSavedCustomMandala(id);
    setSavedList(next);
    if (activeSavedId === id) {
      setActiveSavedId(null);
      setActiveSavedTitle(null);
    }
    showToast('Removed from saved mandalas');
  };

  const shuffleVariation = () => {
    const nextSeed = Math.floor(Math.random() * 99999) + 1;
    updateParams({ seed: nextSeed });
    showToast('Fresh mandala generated');
  };

  const commit = useCallback((next: FillState) => {
    pastRef.current.push(fillsRef.current);
    if (pastRef.current.length > HISTORY_LIMIT) pastRef.current.shift();
    futureRef.current = [];
    fillsRef.current = next;
    setFills(next);
    bump();
  }, []);

  const undo = useCallback(() => {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current.push(fillsRef.current);
    fillsRef.current = prev;
    setFills(prev);
    bump();
  }, []);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(fillsRef.current);
    fillsRef.current = next;
    setFills(next);
    bump();
  }, []);

  const clearAll = useCallback(() => {
    if (Object.keys(fillsRef.current).length) commit({});
  }, [commit]);

  const sampleAt = useCallback(
    (target: EventTarget | null): boolean => {
      const el = target instanceof Element ? target.closest('[data-region-id]') : null;
      if (!el) return false;
      const id = el.getAttribute('data-region-id')!;
      const sampled = fillsRef.current[id];
      if (!sampled) {
        showToast('Uncolored region — tap a colored shape to sample');
        return false;
      }
      useStudioStore.getState().setColor(sampled, true);
      showToast(`Picked ${sampled.toUpperCase()}`);
      return true;
    },
    [showToast],
  );

  const applyAt = useCallback(
    (target: EventTarget | null, erase: boolean) => {
      const parsed = parsedRef.current;
      const el = target instanceof Element ? target.closest('[data-region-id]') : null;
      if (!parsed || !el) return;
      const { color, fillScope: scope, tool: currentTool } = useStudioStore.getState();
      if (!erase && currentTool === 'eyedropper') {
        sampleAt(target);
        return;
      }
      const id = el.getAttribute('data-region-id')!;
      let ids = [id];
      if (scope === 'symmetric') {
        const g = el.getAttribute('data-sym-group');
        if (g) ids = parsed.groups.get(g) ?? ids;
      }
      const next = { ...fillsRef.current };
      let changed = false;
      for (const rid of ids) {
        if (erase) {
          if (rid in next) {
            delete next[rid];
            changed = true;
          }
        } else if (next[rid] !== color) {
          next[rid] = color;
          changed = true;
        }
      }
      if (changed) {
        commit(next);
        if (!erase) {
          for (const rid of ids) {
            const node = parsed.regions.get(rid);
            if (!node) continue;
            node.classList.remove('region-pop');
            void node.getBoundingClientRect();
            node.classList.add('region-pop');
          }
        }
        ambientRain.playTapNote(id, erase);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(6);
        }
      }
    },
    [commit, sampleAt],
  );

  // Tap-vs-drag detection + long-press eyedropper
  const downRef = useRef<{ x: number; y: number; id: number; longPressed: boolean } | null>(null);
  const longPressRef = useRef<number | null>(null);
  const pointersRef = useRef(new Set<number>());
  const multiRef = useRef(false);

  const clearLongPress = () => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    pointersRef.current.add(e.pointerId);
    if (pointersRef.current.size > 1) {
      multiRef.current = true;
      downRef.current = null;
      clearLongPress();
      return;
    }
    multiRef.current = false;
    downRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId, longPressed: false };
    clearLongPress();
    if (e.pointerType !== 'mouse' || e.button === 0) {
      const target = e.target;
      longPressRef.current = window.setTimeout(() => {
        if (!downRef.current || multiRef.current) return;
        downRef.current.longPressed = true;
        sampleAt(target);
      }, 420);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = downRef.current;
    if (!d || d.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_THRESHOLD) clearLongPress();
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    clearLongPress();
    const d = downRef.current;
    downRef.current = null;
    if (!d || d.id !== e.pointerId || multiRef.current || d.longPressed) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_THRESHOLD) return;
    applyAt(e.target, useStudioStore.getState().tool === 'erase');
  };
  const onPointerCancel = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    clearLongPress();
    downRef.current = null;
  };
  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    applyAt(e.target, true);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape' && (saveDialogOpen || libraryOpen)) {
        setSaveDialogOpen(false);
        setLibraryOpen(false);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        openSaveDialog();
      } else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (!mod && e.key.toLowerCase() === 'e') {
        const s = useStudioStore.getState();
        s.setTool(s.tool === 'erase' ? 'fill' : 'erase');
      } else if (!mod && e.key.toLowerCase() === 'i') {
        const s = useStudioStore.getState();
        s.setTool(s.tool === 'eyedropper' ? 'fill' : 'eyedropper');
      } else if (!mod && e.key.toLowerCase() === 's') {
        const s = useStudioStore.getState();
        s.setFillScope(s.fillScope === 'symmetric' ? 'single' : 'symmetric');
      } else if (!mod && e.key === '0') {
        zoomRef.current?.resetTransform();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, saveDialogOpen, libraryOpen, openSaveDialog]);

  // Export options (including Share/Copy + Phone/Desktop Wallpapers + Print)
  useEffect(() => {
    const slug = `samaadhiya-custom-${params.motif}-${params.symmetry}fold-${params.seed}`;
    const render = async (colors = readThemeColors(), blank = false, watermark = false) => {
      const svg = buildStaticSvg(generated.svg, fillsRef.current, colors, { blank, size: EXPORT_SIZE, padding: 40 });
      const lightBg = colors.background.toUpperCase() === '#FFFFFF' || colors.background.toUpperCase() === '#F5F1E8';
      return svgToPng(svg, EXPORT_SIZE, { watermark, lightBg });
    };

    setExportOptions([
      {
        id: 'share',
        label: 'Share / Copy image',
        hint: isSanctuary ? 'Clean · watermark-free' : 'With subtle samaadhiya.com mark',
        run: async () => {
          const blob = await render(readThemeColors(), false, !isSanctuary);
          const res = await shareOrCopyImage(blob, `${slug}.png`, 'My Custom Mandala');
          if (res === 'copied') showToast('Image copied to clipboard');
          else if (res === 'downloaded') showToast('Saved PNG image');
        },
      },
      {
        id: 'png',
        label: 'Download PNG',
        hint: isSanctuary ? '2400 × 2400 · watermark-free' : '2400 × 2400 · subtle corner mark',
        run: async () => downloadBlob(await render(readThemeColors(), false, !isSanctuary), `${slug}.png`),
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
          const colors = readThemeColors();
          const svg = buildStaticSvg(generated.svg, fillsRef.current, { ...colors, background: 'transparent' }, { size: 1200, padding: 20 });
          downloadBlob(await svgToWallpaperPng(svg, 'phone', colors.background), `${slug}-phone-wallpaper.png`);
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
          const colors = readThemeColors();
          const svg = buildStaticSvg(generated.svg, fillsRef.current, { ...colors, background: 'transparent' }, { size: 1400, padding: 20 });
          downloadBlob(await svgToWallpaperPng(svg, 'desktop', colors.background), `${slug}-desktop-wallpaper.png`);
        },
      },
      {
        id: 'print-color',
        label: 'Print-friendly PNG (colored)',
        hint: 'Your colors on white paper',
        run: async () => downloadBlob(await render(PRINT_COLORS), `${slug}-print.png`),
      },
      {
        id: 'print-blank',
        label: 'Blank outline PNG',
        hint: 'Color it by hand, offline',
        run: async () => downloadBlob(await render(PRINT_COLORS, true), `${slug}-outline.png`),
      },
      {
        id: 'print',
        label: 'Print…',
        hint: 'Open the print dialog',
        run: async () => printImage(await render(PRINT_COLORS), 'Samaadhiya — Custom Mandala'),
      },
    ]);
    return () => setExportOptions([]);
  }, [generated.svg, params.motif, params.symmetry, params.seed, setExportOptions, showToast, isSanctuary, navigate]);

  const jsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Samaadhiya Custom Mandala Generator',
      url: `${SITE_URL}/create`,
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description:
        'Generate your own one-of-a-kind fillable vector mandala by tuning symmetry, detail, and motif, then color or export as high-res PNG or wallpaper.',
      image: DEFAULT_OG_IMAGE,
    }),
    [],
  );

  const filledCount = Object.keys(fills).length;
  const artSize = 'calc(min(100cqw, 100cqh) * 0.96)';

  return (
    <div className="fixed inset-0 overflow-hidden overscroll-none bg-bg">
      <SeoHead
        title="Custom Mandala Generator — Create & Color Online | Samaadhiya"
        description="Generate your own one-of-a-kind fillable mandala with 6 to 24 radial axes, custom detail levels, and botanical or geometric motifs — free and ad-free."
        pathname="/create"
        jsonLd={jsonLd}
      />

      <TopUtilityBar
        studio
        title={activeSavedTitle ?? 'Custom Mandala'}
        subtitle={`${params.symmetry}-fold · ${DETAIL_LABELS[params.detail]} · ${generated.regionCount} regions`}
        description="Tune symmetry, detail, and motif to generate an infinite stream of unique, fillable vector mandalas."
        soundscapeName="Harmonic Crystal Drone"
      />

      <main
        className={`absolute inset-0 transition-[padding] duration-500 ${zen ? 'p-2' : 'pb-40 pt-16 sm:pb-24 sm:pt-[4.5rem]'}`}
        aria-label="Custom mandala generator canvas"
      >
        <div className="relative h-full w-full" style={{ containerType: 'size' }}>
          {breathing && <BreathingRing size="calc(min(100cqw, 100cqh) * 1.02)" />}

          <div
            className="absolute inset-0"
            onPointerDownCapture={onPointerDown}
            onPointerMoveCapture={onPointerMove}
            onPointerUpCapture={onPointerUp}
            onPointerCancelCapture={onPointerCancel}
            onContextMenu={onContextMenu}
          >
            <TransformWrapper
              ref={zoomRef}
              minScale={1}
              maxScale={6}
              initialScale={1}
              centerOnInit
              limitToBounds
              doubleClick={{ disabled: true }}
              wheel={{ step: 0.12 }}
              panning={{ velocityDisabled: true }}
            >
              <TransformComponent
                wrapperStyle={{ width: '100%', height: '100%' }}
                contentStyle={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <div
                  ref={hostRef}
                  className={`mandala-host ${tool === 'erase' ? 'is-erasing' : tool === 'eyedropper' ? 'is-picking' : ''}`}
                  style={{ width: artSize, height: artSize }}
                />
              </TransformComponent>
            </TransformWrapper>
          </div>
        </div>
      </main>

      {toast && (
        <div className="chrome pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
          <p className="glass fade-up rounded-full px-4 py-2 text-xs text-ink sm:text-sm">{toast}</p>
        </div>
      )}

      {/* Zoom controls */}
      <div className="chrome glass absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-1 rounded-full p-1 sm:flex">
        <IconButton label="Zoom in" onClick={() => zoomRef.current?.zoomIn(0.5)}>
          <ZoomIn size={17} />
        </IconButton>
        <IconButton label="Zoom out" onClick={() => zoomRef.current?.zoomOut(0.5)}>
          <ZoomOut size={17} />
        </IconButton>
        <IconButton label="Fit to screen (0)" onClick={() => zoomRef.current?.resetTransform()}>
          <Maximize size={16} />
        </IconButton>
      </div>

      <FloatingDock>
        <PaletteBar dimmed={tool === 'erase'} />
        <DockDivider />
        <DockGroup>
          {/* Generator Sliders Popover */}
          <div ref={controlsRef} className="relative">
            <IconButton
              label="Customize mandala shape"
              active={controlsOpen}
              onClick={() => setControlsOpen((o) => !o)}
            >
              <SlidersHorizontal size={17} />
            </IconButton>
            {controlsOpen && (
              <div className="glass fade-up absolute bottom-14 left-1/2 z-40 w-72 -translate-x-1/2 space-y-4 rounded-2xl p-4 sm:w-80">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg text-ink">Mandala Shape</span>
                  <button
                    type="button"
                    onClick={shuffleVariation}
                    className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent hover:text-[#1A1918]"
                  >
                    <Dices size={13} /> New variation
                  </button>
                </div>

                <div>
                  <span className="flex justify-between text-xs text-muted">
                    <span>Symmetry</span>
                    <span className="tabular-nums text-ink">{params.symmetry}-fold</span>
                  </span>
                  <div className="mt-2 grid grid-cols-6 gap-1">
                    {SYMMETRY_CHOICES.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => updateParams({ symmetry: f })}
                        className={`rounded-full py-1.5 text-xs tabular-nums transition-colors ${
                          params.symmetry === f
                            ? 'bg-accent font-medium text-[#1A1918]'
                            : 'bg-surface-2 text-muted hover:text-ink'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="flex justify-between text-xs text-muted">
                    <span>Detail</span>
                    <span className="text-ink">{DETAIL_LABELS[params.detail]}</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    step={1}
                    value={params.detail}
                    onChange={(e) => updateParams({ detail: Number(e.target.value) as GeneratorDetail })}
                    className="calm-range mt-2 w-full"
                  />
                </label>

                <div>
                  <span className="text-xs text-muted">Motif</span>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(Object.keys(MOTIF_LABELS) as GeneratorMotif[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateParams({ motif: m })}
                        className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                          params.motif === m
                            ? 'bg-accent font-medium text-[#1A1918]'
                            : 'bg-surface-2 text-muted hover:text-ink'
                        }`}
                      >
                        {MOTIF_LABELS[m]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <IconButton label="New random variation" onClick={shuffleVariation}>
            <Dices size={17} />
          </IconButton>
          <IconButton label="Save generated mandala (Ctrl+S)" active={Boolean(activeSavedId)} onClick={openSaveDialog}>
            <Save size={17} />
          </IconButton>
          <IconButton
            label={`Saved generated mandalas (${savedList.length})`}
            active={libraryOpen}
            onClick={() => {
              setControlsOpen(false);
              setSaveDialogOpen(false);
              setLibraryOpen((o) => !o);
            }}
          >
            <FolderOpen size={17} />
          </IconButton>

          <DockDivider />

          <IconButton label="Fill" active={tool === 'fill'} onClick={() => setTool('fill')}>
            <PaintBucket size={18} />
          </IconButton>
          <IconButton label="Eyedropper — sample color (I · or long-press)" active={tool === 'eyedropper'} onClick={() => setTool('eyedropper')}>
            <Pipette size={18} />
          </IconButton>
          <IconButton label="Erase fill (E · or right-click)" active={tool === 'erase'} onClick={() => setTool('erase')}>
            <Eraser size={18} />
          </IconButton>

          <DockDivider />

          <button
            type="button"
            onClick={() => setFillScope(fillScope === 'symmetric' ? 'single' : 'symmetric')}
            aria-pressed={fillScope === 'symmetric'}
            title={
              fillScope === 'symmetric'
                ? 'Symmetric fill active (S) — click for single region'
                : 'Single region fill active (S) — click for symmetric mirror'
            }
            aria-label={fillScope === 'symmetric' ? 'Symmetric fill (S)' : 'Single region fill (S)'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs transition-colors sm:h-10 sm:px-3 ${
              fillScope === 'symmetric'
                ? 'bg-accent-soft font-medium text-accent'
                : 'text-muted hover:bg-surface-2 hover:text-ink'
            }`}
          >
            {fillScope === 'symmetric' ? <Flower2 size={16} /> : <CircleDot size={16} />}
            <span>{fillScope === 'symmetric' ? 'Mirror' : 'Single'}</span>
          </button>

          <DockDivider />

          <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={pastRef.current.length === 0}>
            <Undo2 size={18} />
          </IconButton>
          <IconButton label="Redo (Ctrl+Y)" onClick={redo} disabled={futureRef.current.length === 0}>
            <Redo2 size={18} />
          </IconButton>
          <IconButton label="Clear all colors" onClick={clearAll} disabled={filledCount === 0}>
            <Trash2 size={17} />
          </IconButton>
        </DockGroup>
      </FloatingDock>

      {/* Save Generated Mandala Dialog */}
      {saveDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSaveDialogOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Save generated mandala"
        >
          <div className="glass fade-up w-full max-w-sm rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-ink">Save Mandala</h2>
              <button
                type="button"
                onClick={() => setSaveDialogOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Saves both this generated geometry ({params.symmetry}-fold · {generated.regionCount} regions) and your
              current colors on this device.
              {!isSanctuary && (
                <span className="mt-1 block text-faint">
                  Free shelf: {Math.min(savedList.length, FREE_CUSTOM_SAVE_LIMIT)} of {FREE_CUSTOM_SAVE_LIMIT} slots used
                  {atFreeSaveLimit ? ' · Unlock unlimited with Sanctuary' : ''}.
                </span>
              )}
            </p>
            {atFreeSaveLimit && !activeSavedId ? (
              <div className="mt-4 space-y-3">
                <p className="rounded-2xl border border-accent/30 bg-accent-soft/60 p-3.5 text-xs leading-relaxed text-ink">
                  You’ve filled all {FREE_CUSTOM_SAVE_LIMIT} free saved mandala slots. Unlock unlimited saved creations
                  and cloud sync with Samaadhiya Sanctuary, or remove an older mandala from your shelf.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSaveDialogOpen(false);
                      setLibraryOpen(true);
                    }}
                    className="rounded-full bg-surface-2 px-4 py-2 text-xs text-muted hover:text-ink"
                  >
                    Manage shelf
                  </button>
                  <Link
                    to="/sanctuary"
                    onClick={() => setSaveDialogOpen(false)}
                    className="rounded-full bg-accent px-5 py-2 text-xs font-medium text-[#1A1918]"
                  >
                    Explore Sanctuary · $6/mo
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  confirmSave(false);
                }}
                className="mt-4 space-y-4"
              >
                <input
                  type="text"
                  autoFocus
                  maxLength={48}
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Name your mandala"
                  className="w-full rounded-2xl border border-line bg-bg px-4 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  {activeSavedId && (
                    <button
                      type="button"
                      onClick={() => confirmSave(true)}
                      className="rounded-full bg-surface-2 px-4 py-2 text-xs text-muted transition-colors hover:text-ink"
                    >
                      {atFreeSaveLimit ? 'Save as new (Sanctuary)' : 'Save as new'}
                    </button>
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
                  >
                    <Check size={14} /> {activeSavedId ? 'Update' : 'Save'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Saved Generated Mandalas Library */}
      {libraryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setLibraryOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Saved generated mandalas"
        >
          <div className="glass fade-up flex max-h-[82vh] w-full max-w-lg flex-col rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-2xl text-ink">Saved Mandalas</h2>
                <p className="text-xs text-muted">
                  {savedList.length === 0
                    ? 'Your saved custom mandalas will appear here.'
                    : `${savedList.length} saved on this device`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>

            {savedList.length === 0 ? (
              <div className="my-10 text-center text-sm text-muted">
                Tap the <span className="text-ink">Save</span> icon whenever you generate a pattern you love.
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
                {savedList.map((item) => {
                  const pct = Math.min(
                    100,
                    Math.round((Object.keys(item.fills).length / Math.max(1, item.regionCount)) * 100),
                  );
                  const isCurrent = activeSavedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-surface p-3 transition-colors ${
                        isCurrent ? 'border-accent' : 'border-line hover:bg-surface-2'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openSavedItem(item)}
                        className="flex flex-1 flex-col text-left"
                      >
                        <div className="aspect-square w-full p-1">
                          <CustomMandalaThumb item={item} />
                        </div>
                        <p className="mt-2 truncate font-serif text-base leading-tight text-ink">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-faint">
                          {item.params.symmetry}-fold · {pct}% colored
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedItem(item.id)}
                        aria-label={`Delete ${item.title}`}
                        title="Delete"
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-bg/80 text-muted opacity-0 transition-opacity hover:text-accent group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
