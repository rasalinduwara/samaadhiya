import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_PALETTE_ID, getPalette, type Palette } from '../constants/palettes';
import type { ExportOption } from '../types';

export type Theme = 'dark' | 'light';
export type FillTool = 'fill' | 'erase' | 'eyedropper';
export type FillScope = 'single' | 'symmetric';
export type BrushStyle = 'smooth' | 'watercolor';
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';
export const FOLD_OPTIONS = [6, 8, 12, 16, 24] as const;
export type Folds = (typeof FOLD_OPTIONS)[number];

interface StudioState {
  theme: Theme;
  paletteId: string;
  regionPalette: Palette | null;
  customPalettes: Palette[];
  color: string;
  customColor: string;
  tool: FillTool;
  fillScope: FillScope;
  zen: boolean;
  audioOn: boolean;
  breathing: boolean;

  folds: Folds;
  mirror: boolean;
  brushSize: number;
  brushOpacity: number;
  brushStyle: BrushStyle;
  guides: boolean;
  eraser: boolean;

  exportOptions: ExportOption[];

  // Optional cloud sync state (never persisted to localStorage — driven by Supabase session)
  userId: string | null;
  userEmail: string | null;
  syncStatus: SyncStatus;
  syncVersion: number;

  toggleTheme: () => void;
  setPalette: (id: string) => void;
  setRegionPalette: (palette: Palette | null) => void;
  saveCustomPalette: (input: { id?: string; name: string; colors: string[] }) => Palette;
  deleteCustomPalette: (id: string) => void;
  setCustomPalettes: (palettes: Palette[]) => void;
  setColor: (color: string, custom?: boolean) => void;
  setTool: (tool: FillTool) => void;
  setFillScope: (scope: FillScope) => void;
  setZen: (zen: boolean) => void;
  toggleZen: () => void;
  setAudioOn: (on: boolean) => void;
  toggleBreathing: () => void;
  setFolds: (folds: Folds) => void;
  toggleMirror: () => void;
  setBrushSize: (size: number) => void;
  setBrushOpacity: (opacity: number) => void;
  setBrushStyle: (style: BrushStyle) => void;
  toggleGuides: () => void;
  setEraser: (eraser: boolean) => void;
  setExportOptions: (opts: ExportOption[]) => void;
  setAuthUser: (userId: string | null, userEmail: string | null) => void;
  setSyncStatus: (status: SyncStatus) => void;
  bumpSyncVersion: () => void;
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      paletteId: DEFAULT_PALETTE_ID,
      regionPalette: null,
      customPalettes: [],
      color: getPalette(DEFAULT_PALETTE_ID).colors[0]!,
      customColor: '#B48A6A',
      tool: 'fill',
      fillScope: 'single',
      zen: false,
      audioOn: false,
      breathing: false,

      folds: 12,
      mirror: true,
      brushSize: 5,
      brushOpacity: 0.9,
      brushStyle: 'smooth',
      guides: true,
      eraser: false,

      exportOptions: [],

      userId: null,
      userEmail: null,
      syncStatus: 'idle',
      syncVersion: 0,

      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setPalette: (id) => {
        const pal = getPalette(id, get().customPalettes, get().regionPalette);
        set({ paletteId: pal.id, color: pal.colors[0]!, tool: 'fill', eraser: false });
      },
      setRegionPalette: (palette) => {
        if (!palette) {
          set((s) => {
            if (!s.regionPalette) return s;
            const wasActive = s.paletteId === s.regionPalette.id;
            if (!wasActive) return { regionPalette: null };
            const fallback = getPalette(DEFAULT_PALETTE_ID);
            return { regionPalette: null, paletteId: fallback.id, color: fallback.colors[0]! };
          });
          return;
        }
        set({
          regionPalette: palette,
          paletteId: palette.id,
          color: palette.colors[0]!,
          tool: 'fill',
          eraser: false,
        });
      },
      saveCustomPalette: ({ id, name, colors }) => {
        const cleanName = name.trim() || 'My Palette';
        const palette: Palette = {
          id: id ?? `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          colors: colors.map((c) => c.toUpperCase()),
          custom: true,
          updatedAt: Date.now(),
        };
        set((s) => {
          const exists = s.customPalettes.some((p) => p.id === palette.id);
          const next = exists
            ? s.customPalettes.map((p) => (p.id === palette.id ? palette : p))
            : [palette, ...s.customPalettes];
          return {
            customPalettes: next,
            paletteId: palette.id,
            color: palette.colors[0] ?? s.color,
            tool: 'fill',
            eraser: false,
          };
        });
        return palette;
      },
      deleteCustomPalette: (id) =>
        set((s) => {
          const next = s.customPalettes.filter((p) => p.id !== id);
          if (s.paletteId === id) {
            const fallback = getPalette(DEFAULT_PALETTE_ID);
            return { customPalettes: next, paletteId: fallback.id, color: fallback.colors[0]! };
          }
          return { customPalettes: next };
        }),
      setCustomPalettes: (palettes) => set({ customPalettes: palettes }),
      setColor: (color, custom) =>
        set((s) => ({ color, customColor: custom ? color : s.customColor, tool: 'fill', eraser: false })),
      setTool: (tool) => set({ tool }),
      setFillScope: (fillScope) => set({ fillScope }),
      setZen: (zen) => set({ zen }),
      toggleZen: () => set((s) => ({ zen: !s.zen })),
      setAudioOn: (audioOn) => set({ audioOn }),
      toggleBreathing: () => set((s) => ({ breathing: !s.breathing })),
      setFolds: (folds) => set({ folds }),
      toggleMirror: () => set((s) => ({ mirror: !s.mirror })),
      setBrushSize: (brushSize) => set({ brushSize }),
      setBrushOpacity: (brushOpacity) => set({ brushOpacity }),
      setBrushStyle: (brushStyle) => set({ brushStyle }),
      toggleGuides: () => set((s) => ({ guides: !s.guides })),
      setEraser: (eraser) => set({ eraser }),
      setExportOptions: (exportOptions) => set({ exportOptions }),
      setAuthUser: (userId, userEmail) => set({ userId, userEmail }),
      setSyncStatus: (syncStatus) => set({ syncStatus }),
      bumpSyncVersion: () => set((s) => ({ syncVersion: s.syncVersion + 1 })),
    }),
    {
      name: 'samaadhiya_prefs',
      version: 2,
      partialize: (s) => ({
        theme: s.theme,
        paletteId: s.paletteId,
        customPalettes: s.customPalettes,
        color: s.color,
        customColor: s.customColor,
        fillScope: s.fillScope,
        breathing: s.breathing,
        folds: s.folds,
        mirror: s.mirror,
        brushSize: s.brushSize,
        brushOpacity: s.brushOpacity,
        brushStyle: s.brushStyle,
        guides: s.guides,
      }),
    },
  ),
);
