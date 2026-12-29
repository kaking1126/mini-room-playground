import type * as THREE from 'three';

export type HousingStyle =
  | 'japan'
  | 'china'
  | 'korea'
  | 'taiwan'
  | 'france'
  | 'england'
  | 'germany'
  | 'america';
export type TimeOfDay = 'morning' | 'sunset' | 'night';
export type WeatherType = 'clear' | 'rain' | 'snow';
export type AudioMode = 'off' | 'fireplace' | 'music';
export type ViewMode = 'street' | 'inside';
export type InteriorZone = 'overview' | 'floor1' | 'floor2' | 'garden';

export interface PerfStats {
  fps: number;
  calls: number;
  triangles: number;
  lights: number;
}

export interface PalettePreset {
  id: string;
  name: string;
  swatch: string;
  wall: string;
  wallSecondary: string;
  floor: string;
  wood: string;
  accent: string;
  rug: string;
  base: string;
}

export interface StyleMeta {
  id: HousingStyle;
  label: string;
  subtitle: string;
  badgeColor: string;
  side: 'north' | 'south';
  palettes: [PalettePreset, PalettePreset, PalettePreset];
}

export interface InteractiveItemMeta {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  icon: string;
  /** World-space position of camera when inspecting this item at user level */
  cameraPos: [number, number, number];
  /** World-space point the camera looks at during inspection */
  cameraTarget: [number, number, number];
  /** Contextual action button label (when active / inactive) */
  actionLabelOn: string;
  actionLabelOff: string;
  defaultActive: boolean;
  /** Optional cycle action (e.g., artwork or TV channel) */
  cycleCount?: number;
  cycleLabels?: string[];
}

export interface InteractiveItemHandle {
  meta: InteractiveItemMeta;
  group: THREE.Group;
  hitObjects: THREE.Object3D[];
  update: (
    dt: number,
    elapsed: number,
    active: boolean,
    focused: boolean,
    cycleIndex: number,
    timeOfDay: TimeOfDay,
    weather: WeatherType
  ) => void;
  onPaletteChange?: (palette: PalettePreset) => void;
}

export interface RoomBuildResult {
  root: THREE.Group;
  items: InteractiveItemHandle[];
  applyPalette: (palette: PalettePreset) => void;
  setWindowBackdrop: (timeOfDay: TimeOfDay, weather: WeatherType) => void;
  setViewMode?: (mode: ViewMode) => void;
  exteriorHitObjects?: THREE.Object3D[];
  update: (dt: number, elapsed: number, timeOfDay: TimeOfDay, weather: WeatherType) => void;
  windowAnchor: {
    position: [number, number, number];
    normal: 'back' | 'left';
    width: number;
    height: number;
  };
}
