import { create } from "zustand";
import { useEditorStore } from "../state/store";
import type { DesignState } from "../state/types";

export type AlertKind = "info" | "success" | "warning" | "danger";

export interface AlertItem {
  id: number;
  kind: AlertKind;
  title: string;
  message: string;
}

export type LeftTab = "design" | "picture" | "elements" | "brand";

export type DialogId = "map" | "series" | "export" | "icons";

export interface ExportSettings {
  format: "png" | "jpeg";
  quality: number;
}

let nextAlertId = 1;

interface UIState {
  alerts: AlertItem[];
  pushAlert: (kind: AlertKind, title: string, message?: string) => void;
  dismissAlert: (id: number) => void;

  leftTab: LeftTab;
  setLeftTab: (tab: LeftTab) => void;

  dialog: DialogId | null;
  replaceIconTargetId: string | null;
  openDialog: (dialog: DialogId) => void;
  openIconPicker: (replaceTargetId?: string | null) => void;
  closeDialog: () => void;

  /** Text layer being edited in place on the canvas. */
  editingTextId: string | null;
  setEditingText: (id: string | null) => void;

  exportSettings: ExportSettings;
  setExportSettings: (patch: Partial<ExportSettings>) => void;
  exportBusy: boolean;
  setExportBusy: (busy: boolean) => void;

  /** The design as last saved, exported or opened; used to warn before leaving. */
  saved: DesignState | null;
  markSaved: () => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  alerts: [],

  pushAlert: (kind, title, message = "") => {
    const id = nextAlertId++;
    set((state) => ({
      alerts: [...state.alerts.slice(-2), { id, kind, title, message }],
    }));
    if (kind !== "danger") {
      setTimeout(() => get().dismissAlert(id), 4500);
    }
  },

  dismissAlert: (id) =>
    set((state) => ({ alerts: state.alerts.filter((a) => a.id !== id) })),

  leftTab: "design",
  setLeftTab: (leftTab) => set({ leftTab }),

  dialog: null,
  replaceIconTargetId: null,
  openDialog: (dialog) => set({ dialog }),
  openIconPicker: (replaceIconTargetId = null) =>
    set({ dialog: "icons", replaceIconTargetId }),
  closeDialog: () => set({ dialog: null, replaceIconTargetId: null }),

  editingTextId: null,
  setEditingText: (editingTextId) => set({ editingTextId }),

  exportSettings: { format: "png", quality: 90 },
  setExportSettings: (patch) =>
    set((state) => ({ exportSettings: { ...state.exportSettings, ...patch } })),
  exportBusy: false,
  setExportBusy: (exportBusy) => set({ exportBusy }),

  saved: null,
  markSaved: () => {
    const { doc, backgroundColor, layers } = useEditorStore.getState();
    set({ saved: { doc, backgroundColor, layers } });
  },
}));
