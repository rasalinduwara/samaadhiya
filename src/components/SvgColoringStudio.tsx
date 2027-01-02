import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import {
  BookOpen,
  CircleDot,
  Eraser,
  Flower2,
  Lock,
  Maximize,
  PaintBucket,
  Pipette,
  Redo2,
  Sparkles,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ArtworkMeta, FillState, WorldCollection } from '../types';
import { TIER_INFO } from '../types';
import {
  PRINT_COLORS,
  buildStaticSvg,
  downloadBlob,
  fetchArtworkSvg,
  parseArtworkSvg,
  printImage,
  readThemeColors,
  shareOrCopyImage,
  svgToPng,
  svgToWallpaperPng,
  type ParsedArtwork,
} from '../engine/svgColoring';
import { createDebounced, loadFills, saveFills } from '../store/persistence';
import { pushArtwork } from '../store/cloudSync';
import { useStudioStore } from '../store/useStudioStore';
import { getArtworkDetail } from '../constants/artworkDetails';
import { buildArtworkJsonLd, getArtworkAccessibleLabel } from '../constants/seo';
import { ambientRain } from '../engine/audioEngine';
import { useEntitlements } from '../hooks/useEntitlements';
import { DockDivider, DockGroup, FloatingDock, PaletteBar } from './FloatingDock';
import { IconButton, TopUtilityBar } from './TopUtilityBar';
import { BreathingRing } from './BreathingRing';
import { LogoMark } from './Logo';
import { SeoHead } from './SeoHead';

const REGIONAL_SOUNDSCAPES = new Set([
  'koto-chimes',
  'oud-fifths',
  'tanpura-drone',
  'marimba-breeze',
  'aegean-lyre',
]);

const HISTORY_LIMIT = 50;
const TAP_THRESHOLD = 6; // px of movement before a press counts as a pan
const EXPORT_SIZE = 2400;

export function SvgColoringStudio({
  artwork,
  artworks,
  collection,
}: {
  artwork: ArtworkMeta;
  artworks: ArtworkMeta[];
  collection?: WorldCollection;
}) {
  const navigate = useNavigate();
  const { isSanctuary, isArtworkUnlocked, canPrintArtwork } = useEntitlements();
  const unlocked = isArtworkUnlocked(artwork);
  const canPrint = canPrintArtwork(artwork);
  const [privacyVeil, setPrivacyVeil] = useState(false);

  const detail = getArtworkDetail(artwork.id, artwork.category, artwork.collectionId);
  const isRegionalSoundscape = REGIONAL_SOUNDSCAPES.has(detail.soundscape);
  const activeSoundscape = !isSanctuary && isRegionalSoundscape ? 'gentle-rain' : detail.soundscape;
  const displayedSoundscapeName =
    !isSanctuary && isRegionalSoundscape
      ? `${detail.soundscapeName} (Sanctuary · playing Warm Rain)`
      : detail.soundscapeName;
  const accessibleLabel = getArtworkAccessibleLabel(artwork, collection);
  const seoDescription = useMemo(() => {
    const origin = collection ? ` from the ${collection.title} (${collection.country}) collection` : '';
    return `Color ${artwork.title}${origin} — a ${artwork.complexityTier.toLowerCase()} ${artwork.symmetryAxes}-fold mandala with ${artwork.regionCount} fillable regions. ${detail.description}`;
  }, [artwork, collection, detail.description]);
  const artworkJsonLd = useMemo(
    () => buildArtworkJsonLd(artwork, seoDescription, collection),
    [artwork, seoDescription, collection],
  );
  const currentIdx = artworks.findIndex((a) => a.id === artwork.id);
  const prevArtwork = currentIdx >= 0 && artworks.length > 1 ? artworks[(currentIdx - 1 + artworks.length) % artworks.length] : undefined;
  const nextArtwork = currentIdx >= 0 && artworks.length > 1 ? artworks[(currentIdx + 1) % artworks.length] : undefined;

  // Set this artwork's ambient soundscape (regional soundscapes unlocked with Sanctuary)
  useEffect(() => {
    ambientRain.setScene(activeSoundscape, artwork.id);
  }, [activeSoundscape, artwork.id]);

  // Pre-load the country collection's curated default palette automatically
  useEffect(() => {
    const setRegionPalette = useStudioStore.getState().setRegionPalette;
    if (collection && collection.defaultPalette.length > 0) {
      setRegionPalette({
        id: `collection-${collection.id}`,
        name: collection.title,
        colors: collection.defaultPalette,
      });
    } else {
      setRegionPalette(null);
    }
    return () => {
      useStudioStore.getState().setRegionPalette(null);
    };
  }, [collection]);

  const hostRef = useRef<HTMLDivElement>(null);
  const parsedRef = useRef<ParsedArtwork | null>(null);
  const markupRef = useRef('');
  const appliedRef = useRef<FillState>({});
  const zoomRef = useRef<ReactZoomPanPinchRef>(null);

  const [fills, setFills] = useState<FillState>(() => loadFills(artwork.id));
  const fillsRef = useRef(fills);
  const pastRef = useRef<FillState[]>([]);
  const futureRef = useRef<FillState[]>([]);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [showHint, setShowHint] = useState(() => !localStorage.getItem('samaadhiya_hint_seen'));
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  }, []);

  const tool = useStudioStore((s) => s.tool);
  const setTool = useStudioStore((s) => s.setTool);
  const fillScope = useStudioStore((s) => s.fillScope);
  const setFillScope = useStudioStore((s) => s.setFillScope);
  const breathing = useStudioStore((s) => s.breathing);
  const zen = useStudioStore((s) => s.zen);
  const setExportOptions = useStudioStore((s) => s.setExportOptions);

  // ---- Load & inline the SVG -------------------------------------------------
  useEffect(() => {
    let alive = true;
    setStatus('loading');
    fetchArtworkSvg(artwork.file)
      .then((markup) => {
        if (!alive || !hostRef.current) return;
        markupRef.current = markup;
        const parsed = parseArtworkSvg(markup);
        parsed.svg.setAttribute('role', 'img');
        parsed.svg.setAttribute('aria-label', accessibleLabel);
        const existingTitle = parsed.svg.querySelector('title');
        if (existingTitle) {
          existingTitle.textContent = accessibleLabel;
        } else {
          const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'title');
          titleEl.textContent = accessibleLabel;
          parsed.svg.prepend(titleEl);
        }
        hostRef.current.replaceChildren(parsed.svg);
        parsedRef.current = parsed;
        appliedRef.current = {};
        setStatus('ready');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, [artwork.file, accessibleLabel]);

  // ---- Apply fills to the live DOM (diffed, no React re-render of paths) -----
  useLayoutEffect(() => {
    const parsed = parsedRef.current;
    if (!parsed || status !== 'ready') return;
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
  }, [fills, status]);

  // ---- Auto-save (localStorage + optional cloud sync) -------------------------
  const saverRef = useRef(
    createDebounced((f: FillState) => {
      const ts = saveFills(artwork.id, f);
      void pushArtwork(artwork.id, f, ts);
    }, 400),
  );
  useEffect(() => {
    if (status === 'ready') saverRef.current(fills);
  }, [fills, status]);

  // Refresh from localStorage if cloud sync pulled newer progress
  const syncVersion = useStudioStore((s) => s.syncVersion);
  useEffect(() => {
    if (syncVersion === 0) return;
    const loaded = loadFills(artwork.id);
    fillsRef.current = loaded;
    setFills(loaded);
  }, [syncVersion, artwork.id]);
  useEffect(() => {
    const saver = saverRef.current;
    const flush = () => saver.flush();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      saver.flush();
    };
  }, []);

  // ---- History ----------------------------------------------------------------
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

  // ---- Eyedropper & Fill logic ------------------------------------------------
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
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(8);
      }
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
        // Subtle 160ms fade-in pulse on newly filled regions
        if (!erase) {
          for (const rid of ids) {
            const node = parsed.regions.get(rid);
            if (!node) continue;
            node.classList.remove('region-pop');
            void node.getBoundingClientRect();
            node.classList.add('region-pop');
          }
        }
        // Gentle marimba/kalimba note (only when ambient audio is turned on) + subtle mobile haptic
        ambientRain.playTapNote(id, erase);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(6);
        }
      }
      if (showHint) {
        setShowHint(false);
        localStorage.setItem('samaadhiya_hint_seen', '1');
      }
    },
    [commit, sampleAt, showHint],
  );

  // Tap-vs-drag detection + 420ms long-press eyedropper.
  const downRef = useRef<{ x: number; y: number; id: number; target: EventTarget | null; longPressed: boolean } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pointersRef = useRef(new Set<number>());
  const multiRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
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
    downRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId, target: e.target, longPressed: false };
    clearLongPress();
    if (e.pointerType !== 'mouse' || e.button === 0) {
      const target = e.target;
      longPressTimerRef.current = window.setTimeout(() => {
        if (!downRef.current || multiRef.current) return;
        downRef.current.longPressed = true;
        sampleAt(target);
      }, 420);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = downRef.current;
    if (!d || d.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_THRESHOLD) {
      clearLongPress();
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    clearLongPress();
    const d = downRef.current;
    downRef.current = null;
    if (!d || d.id !== e.pointerId || multiRef.current || d.longPressed) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_THRESHOLD) return;
    if (!unlocked) {
      showToast('Sanctuary Preview — unlock with Sanctuary or an E-Book to color');
      return;
    }
    applyAt(e.target, useStudioStore.getState().tool === 'erase');
  };
  const onPointerCancel = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    clearLongPress();
    downRef.current = null;
  };
  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!unlocked) {
      showToast('Preview mode — saving and right-click are disabled');
      return;
    }
    applyAt(e.target, true);
  };

  // Anti-screenshot & anti-print deterrents when viewing a locked Sanctuary Preview
  useEffect(() => {
    if (unlocked) {
      setPrivacyVeil(false);
      return;
    }
    const onBlur = () => setPrivacyVeil(true);
    const onFocus = () => setPrivacyVeil(false);
    const onVis = () => setPrivacyVeil(document.hidden);
    const onProtectKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'PrintScreen' || (mod && (e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 's'))) {
        e.preventDefault();
        setPrivacyVeil(true);
        showToast('Preview mode — unlock Sanctuary to save or print this mandala');
        window.setTimeout(() => setPrivacyVeil(false), 1200);
      }
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onProtectKey, true);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('keydown', onProtectKey, true);
    };
  }, [unlocked, showToast]);

  // Block browser Ctrl/Cmd+P printing for Online-only E-Book buyers on paid plates
  useEffect(() => {
    if (!unlocked || canPrint) return;
    const onPrintKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        showToast('Online E-Book edition — get a Printable PDF on Print Books to print');
      }
    };
    window.addEventListener('keydown', onPrintKey, true);
    return () => window.removeEventListener('keydown', onPrintKey, true);
  }, [unlocked, canPrint, showToast]);

  const jumpTo = useCallback(
    (target?: ArtworkMeta) => {
      if (!target) return;
      saverRef.current.flush();
      navigate(`/art/${target.id}`);
    },
    [navigate],
  );

  // ---- Keyboard shortcuts -----------------------------------------------------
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
        s.setTool(s.tool === 'erase' ? 'fill' : 'erase');
      } else if (!mod && e.key.toLowerCase() === 'i') {
        const s = useStudioStore.getState();
        s.setTool(s.tool === 'eyedropper' ? 'fill' : 'eyedropper');
      } else if (!mod && e.key.toLowerCase() === 's') {
        const s = useStudioStore.getState();
        s.setFillScope(s.fillScope === 'symmetric' ? 'single' : 'symmetric');
      } else if (!mod && e.key === '0') {
        zoomRef.current?.resetTransform();
      } else if (!mod && e.key === ']') {
        jumpTo(nextArtwork);
      } else if (!mod && e.key === '[') {
        jumpTo(prevArtwork);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, jumpTo, nextArtwork, prevArtwork]);

  // ---- Export -----------------------------------------------------------------
  useEffect(() => {
    if (!unlocked) {
      setExportOptions([]);
      return () => setExportOptions([]);
    }
    const slug = `samaadhiya-${artwork.id}`;
    const render = async (colors = readThemeColors(), blank = false, watermark = false) => {
      const markup = markupRef.current || (await fetchArtworkSvg(artwork.file));
      const svg = buildStaticSvg(markup, fillsRef.current, colors, { blank, size: EXPORT_SIZE, padding: 40 });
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
          const res = await shareOrCopyImage(blob, `${slug}.png`, artwork.title);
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
          const markup = markupRef.current || (await fetchArtworkSvg(artwork.file));
          const svg = buildStaticSvg(markup, fillsRef.current, { ...colors, background: 'transparent' }, { size: 1200, padding: 20 });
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
          const markup = markupRef.current || (await fetchArtworkSvg(artwork.file));
          const svg = buildStaticSvg(markup, fillsRef.current, { ...colors, background: 'transparent' }, { size: 1400, padding: 20 });
          downloadBlob(await svgToWallpaperPng(svg, 'desktop', colors.background), `${slug}-desktop-wallpaper.png`);
        },
      },
      {
        id: 'print-color',
        label: canPrint ? 'Print-friendly PNG (colored)' : 'Print-friendly PNG · Printable PDF',
        hint: canPrint ? 'Your colors on white paper' : 'Upgrade to Printable PDF Edition or Sanctuary',
        run: async () => {
          if (!canPrint) {
            navigate('/books');
            return false;
          }
          downloadBlob(await render(PRINT_COLORS), `${slug}-print.png`);
        },
      },
      {
        id: 'print-blank',
        label: canPrint ? 'Blank outline PNG' : 'Blank outline PNG · Printable PDF',
        hint: canPrint ? 'Color it by hand, offline' : 'Upgrade to Printable PDF Edition or Sanctuary',
        run: async () => {
          if (!canPrint) {
            navigate('/books');
            return false;
          }
          downloadBlob(await render(PRINT_COLORS, true), `${slug}-outline.png`);
        },
      },
      {
        id: 'print',
        label: canPrint ? 'Print…' : 'Print… · Printable PDF',
        hint: canPrint ? 'Open the print dialog' : 'Upgrade to Printable PDF Edition or Sanctuary',
        run: async () => {
          if (!canPrint) {
            navigate('/books');
            return false;
          }
          printImage(await render(PRINT_COLORS), `Samaadhiya — ${artwork.title}`);
        },
      },
    ]);
    return () => setExportOptions([]);
  }, [artwork.file, artwork.id, artwork.title, setExportOptions, showToast, unlocked, isSanctuary, canPrint, navigate]);

  const filledCount = Object.keys(fills).length;
  const progress = Math.min(100, Math.round((filledCount / Math.max(1, artwork.regionCount)) * 100));
  const artSize = 'calc(min(100cqw, 100cqh) * 0.96)';

  return (
    <div className="fixed inset-0 overflow-hidden overscroll-none bg-bg">
      <SeoHead
        title={`${artwork.title} — ${collection ? `${collection.country} ` : ''}Mandala Coloring | Samaadhiya`}
        description={seoDescription}
        pathname={`/art/${artwork.id}`}
        jsonLd={artworkJsonLd}
      />
      <TopUtilityBar
        studio
        title={artwork.title}
        subtitle={
          !unlocked
            ? `Sanctuary Preview · ${artwork.regionCount} regions`
            : `${TIER_INFO[artwork.tier].label} · ${progress}% colored`
        }
        description={detail.description}
        soundscapeName={displayedSoundscapeName}
        onPrev={prevArtwork ? () => jumpTo(prevArtwork) : undefined}
        onNext={nextArtwork ? () => jumpTo(nextArtwork) : undefined}
        prevTitle={prevArtwork?.title}
        nextTitle={nextArtwork?.title}
      />

      <main
        className={`absolute inset-0 transition-[padding] duration-500 ${zen ? 'p-2' : 'pb-40 pt-16 sm:pb-24 sm:pt-[4.5rem]'}`}
        aria-label={`${artwork.title} coloring canvas`}
      >
        <div className="relative h-full w-full" style={{ containerType: 'size' }}>
          {breathing && <BreathingRing size="calc(min(100cqw, 100cqh) * 1.02)" />}

          <div
            className={`absolute inset-0 select-none ${!unlocked ? 'preview-protected' : ''}`}
            onPointerDownCapture={onPointerDown}
            onPointerMoveCapture={onPointerMove}
            onPointerUpCapture={onPointerUp}
            onPointerCancelCapture={onPointerCancel}
            onContextMenu={onContextMenu}
            onDragStart={(e) => {
              if (!unlocked) e.preventDefault();
            }}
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
                  className={`mandala-host ${tool === 'erase' ? 'is-erasing' : tool === 'eyedropper' ? 'is-picking' : ''} transition-opacity duration-500 ${
                    status === 'ready' ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={{ width: artSize, height: artSize }}
                />
              </TransformComponent>
            </TransformWrapper>

            {!unlocked && status === 'ready' && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 select-none overflow-hidden opacity-[0.14]"
                >
                  <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <pattern id="sanctuary-wm" width="260" height="170" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)">
                        <text
                          x="14"
                          y="65"
                          fill="currentColor"
                          fontSize="13"
                          letterSpacing="3"
                          fontFamily="Georgia, serif"
                        >
                          SAMAADHIYA SANCTUARY PREVIEW
                        </text>
                        <text
                          x="56"
                          y="130"
                          fill="currentColor"
                          fontSize="10"
                          letterSpacing="2.5"
                          fontFamily="system-ui, sans-serif"
                        >
                          UNLOCK TO COLOR OR SAVE
                        </text>
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#sanctuary-wm)" className="text-ink" />
                  </svg>
                </div>

                {privacyVeil && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-bg/95 px-6 text-center backdrop-blur-2xl">
                    <Lock size={24} className="text-accent" />
                    <p className="mt-3 font-serif text-2xl text-ink">Sanctuary Preview Protected</p>
                    <p className="mt-1 max-w-xs text-xs text-muted">
                      Return focus to continue admiring, or unlock Sanctuary to color and export cleanly.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {status === 'loading' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <LogoMark size={64} className="slow-spin opacity-60" />
            </div>
          )}
          {status === 'error' && (
            <div className="absolute inset-0 flex items-center justify-center text-center text-muted">
              This mandala could not be loaded. Please go back and try again.
            </div>
          )}
        </div>
      </main>

      {toast && (
        <div className="chrome pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
          <p className="glass fade-up rounded-full px-4 py-2 text-xs text-ink sm:text-sm">{toast}</p>
        </div>
      )}

      {showHint && !toast && status === 'ready' && (
        <div className="chrome pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
          <p className="glass fade-up rounded-full px-4 py-2 text-center text-xs text-muted sm:text-sm">
            Tap to fill · Long-press or press I to pick color · Pinch or scroll to zoom
          </p>
        </div>
      )}

      {/* Zoom controls */}
      <div className="chrome absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-1 rounded-full p-1 glass sm:flex">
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

      {unlocked ? (
        <FloatingDock>
          <PaletteBar dimmed={tool === 'erase'} />
          <DockDivider />
          <DockGroup>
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
      ) : (
        <div className="chrome fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
          <div className="glass fade-up flex flex-wrap items-center justify-center gap-3 rounded-3xl border border-accent/30 px-5 py-3 text-xs sm:rounded-full">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <Lock size={14} className="text-accent" />
              <span>Sanctuary Preview · Zoom &amp; admire freely</span>
            </span>
            <Link
              to="/sanctuary"
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
            >
              <Sparkles size={13} />
              <span>Unlock with Sanctuary · $6/mo</span>
            </Link>
            <Link
              to="/books"
              className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-1.5 text-muted transition-colors hover:text-ink"
            >
              <BookOpen size={13} />
              <span>Or E-Book ($8)</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
