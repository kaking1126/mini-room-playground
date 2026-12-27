import type { StyleMeta, TimeOfDay } from '../types';

export const STYLE_LIST: StyleMeta[] = [
  {
    id: 'japanese',
    label: 'Japanese',
    subtitle: 'Washitsu Tea Room',
    badgeColor: '#c96f4b',
    palettes: [
      {
        id: 'jp-hinoki',
        name: 'Hinoki & Matcha',
        swatch: '#d8c3a5',
        wall: '#e6dcc8',
        wallSecondary: '#d8ccb4',
        floor: '#c8be8b',
        wood: '#9e6b43',
        accent: '#b84a39',
        rug: '#6e835c',
        base: '#5f432c',
      },
      {
        id: 'jp-sakura',
        name: 'Sakura Mist',
        swatch: '#e8c7cb',
        wall: '#f2e6e4',
        wallSecondary: '#e5d4d1',
        floor: '#d2c8a2',
        wood: '#8b5e4b',
        accent: '#d47486',
        rug: '#a66b77',
        base: '#543b32',
      },
      {
        id: 'jp-kyoto',
        name: 'Kyoto Charcoal',
        swatch: '#5e625e',
        wall: '#cfc9be',
        wallSecondary: '#b9b2a6',
        floor: '#b4ad82',
        wood: '#4d3b31',
        accent: '#c48f3d',
        rug: '#4b5a52',
        base: '#2e2520',
      },
    ],
  },
  {
    id: 'chinese',
    label: 'Chinese',
    subtitle: 'Courtyard Salon',
    badgeColor: '#b9382c',
    palettes: [
      {
        id: 'cn-vermilion',
        name: 'Vermilion & Jade',
        swatch: '#b8372a',
        wall: '#e9dcc6',
        wallSecondary: '#dcccb0',
        floor: '#7f5539',
        wood: '#56291e',
        accent: '#c13227',
        rug: '#2f6a5f',
        base: '#3a1f18',
      },
      {
        id: 'cn-ink',
        name: 'Ink & Celadon',
        swatch: '#7da196',
        wall: '#e2e5de',
        wallSecondary: '#cfd4ca',
        floor: '#6e6559',
        wood: '#3a342e',
        accent: '#5d8c80',
        rug: '#4e6b66',
        base: '#292522',
      },
      {
        id: 'cn-imperial',
        name: 'Amber Gold',
        swatch: '#c89132',
        wall: '#ecd9bc',
        wallSecondary: '#dfcaa6',
        floor: '#6e3f27',
        wood: '#4b2217',
        accent: '#cf952f',
        rug: '#8f2e24',
        base: '#331912',
      },
    ],
  },
  {
    id: 'european',
    label: 'European',
    subtitle: 'Classic Parlor',
    badgeColor: '#4c6f8c',
    palettes: [
      {
        id: 'eu-parlor',
        name: 'Sage & Cream',
        swatch: '#7f9585',
        wall: '#d8ddd4',
        wallSecondary: '#ebe8df',
        floor: '#7d5639',
        wood: '#5a3a26',
        accent: '#b88f4c',
        rug: '#7b3135',
        base: '#3c291d',
      },
      {
        id: 'eu-paris',
        name: 'Parisian Blue',
        swatch: '#5d7691',
        wall: '#cfd6df',
        wallSecondary: '#e8e5df',
        floor: '#8c6b4b',
        wood: '#4d3728',
        accent: '#c49d56',
        rug: '#374c63',
        base: '#2f2620',
      },
      {
        id: 'eu-bordeaux',
        name: 'Velvet Library',
        swatch: '#6d3138',
        wall: '#5d6b62',
        wallSecondary: '#cfc6b8',
        floor: '#5d3e2b',
        wood: '#3d2619',
        accent: '#c79748',
        rug: '#722c31',
        base: '#281a13',
      },
    ],
  },
  {
    id: 'american',
    label: 'American',
    subtitle: 'Mid-Century Cabin',
    badgeColor: '#d07d3e',
    palettes: [
      {
        id: 'us-mcm',
        name: 'Walnut & Rust',
        swatch: '#c96f3a',
        wall: '#ede4d4',
        wallSecondary: '#d8c3a5',
        floor: '#9f6b41',
        wood: '#6b4226',
        accent: '#cc5e31',
        rug: '#3f6e78',
        base: '#402a1d',
      },
      {
        id: 'us-forest',
        name: 'Pine Lodge',
        swatch: '#4d6f52',
        wall: '#e3dfd3',
        wallSecondary: '#9c7858',
        floor: '#7f5534',
        wood: '#563924',
        accent: '#d99a3a',
        rug: '#3b5c47',
        base: '#33241a',
      },
      {
        id: 'us-diner',
        name: 'Desert Teal',
        swatch: '#4d9398',
        wall: '#f0e2d0',
        wallSecondary: '#e2c5a8',
        floor: '#b07b51',
        wood: '#7a4b2a',
        accent: '#2e8891',
        rug: '#c96f4b',
        base: '#452b1d',
      },
    ],
  },
];

export interface TimeLightingPreset {
  label: string;
  bgTop: string;
  bgBottom: string;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  fillColor: string;
  fillIntensity: number;
  skyTop: string;
  skyBottom: string;
  exposure: number;
}

export const TIME_PRESETS: Record<TimeOfDay, TimeLightingPreset> = {
  morning: {
    label: 'Morning',
    bgTop: '#d7e6f5',
    bgBottom: '#f2e8da',
    ambientColor: '#fff8ec',
    ambientIntensity: 0.65,
    hemiSky: '#c8e4ff',
    hemiGround: '#d8b896',
    hemiIntensity: 0.9,
    keyColor: '#fff1d6',
    keyIntensity: 2.1,
    keyPos: [7.5, 10.5, 6.5],
    fillColor: '#b7d7f7',
    fillIntensity: 0.55,
    skyTop: '#5ca9e6',
    skyBottom: '#f5e4c8',
    exposure: 1.05,
  },
  sunset: {
    label: 'Sunset',
    bgTop: '#3e3259',
    bgBottom: '#d98a5f',
    ambientColor: '#ffcfab',
    ambientIntensity: 0.45,
    hemiSky: '#ff9b71',
    hemiGround: '#593c3a',
    hemiIntensity: 0.65,
    keyColor: '#ff9854',
    keyIntensity: 1.9,
    keyPos: [8.5, 5.2, 4.5],
    fillColor: '#7b8cde',
    fillIntensity: 0.55,
    skyTop: '#3a2c5f',
    skyBottom: '#ff9b62',
    exposure: 1.02,
  },
  night: {
    label: 'Night',
    bgTop: '#0d1323',
    bgBottom: '#1c243a',
    ambientColor: '#5c72a8',
    ambientIntensity: 0.34,
    hemiSky: '#3b4e80',
    hemiGround: '#241c1c',
    hemiIntensity: 0.45,
    keyColor: '#9ab6f5',
    keyIntensity: 0.9,
    keyPos: [6.5, 9.0, 5.5],
    fillColor: '#3f4c7a',
    fillIntensity: 0.35,
    skyTop: '#0b1021',
    skyBottom: '#23325c',
    exposure: 1.08,
  },
};

export function getStyleMeta(id: string): StyleMeta {
  return STYLE_LIST.find((s) => s.id === id) ?? STYLE_LIST[0];
}
