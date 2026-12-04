import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_PALETTE_ID, getPalette } from '../constants/palettes';
import type { ExportOption } from '../types';

export type Theme = 'dark' | 'light';
export type FillTool = 'fill' | 'erase';
export type FillScope = 'single' | 'symmetric';
export const FOLD_OPTIONS = [6, 8, 12, 16, 24] as const;
export type Folds = (typeof FOLD_OPTIONS)[number];

interface StudioState {
  theme: Theme;
  paletteId: string;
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
  guides: boolean;
  eraser: boolean;

  exportOptions: ExportOption[];

  toggleTheme: () => void;
  setPalette: (id: string) => void;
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
  toggleGuides: () => void;
  setEraser: (eraser: boolean) => void;
  setExportOptions: (opts: ExportOption[]) => void;
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set) => ({
      theme: 'dark',
      paletteId: DEFAULT_PALETTE_ID,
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
      guides: true,
      eraser: false,

      exportOptions: [],

      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setPalette: (id) => set({ paletteId: id, color: getPalette(id).colors[0]!, tool: 'fill', eraser: false }),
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
      toggleGuides: () => set((s) => ({ guides: !s.guides })),
      setEraser: (eraser) => set({ eraser }),
      setExportOptions: (exportOptions) => set({ exportOptions }),
    }),
    {
      name: 'samaadhiya_prefs',
      version: 1,
      partialize: (s) => ({
        theme: s.theme,
        paletteId: s.paletteId,
        color: s.color,
        customColor: s.customColor,
        fillScope: s.fillScope,
        breathing: s.breathing,
        folds: s.folds,
        mirror: s.mirror,
        brushSize: s.brushSize,
        brushOpacity: s.brushOpacity,
        guides: s.guides,
      }),
    },
  ),
);
