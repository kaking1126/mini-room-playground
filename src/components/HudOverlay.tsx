import React from 'react';
import {
  ArrowLeft,
  Building2,
  CloudRain,
  CloudSnow,
  Compass,
  DoorOpen,
  Flame,
  Home,
  Image,
  Moon,
  Mountain,
  Music,
  Palette,
  Power,
  RefreshCw,
  Sailboat,
  Sun,
  Sunrise,
  Sunset,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { getStyleMeta, STYLE_LIST } from '../data/styles';
import type { HoverInfo } from '../scene/RoomEngine';
import type {
  AudioMode,
  BackgroundPreset,
  HousingStyle,
  InteractiveItemMeta,
  PalettePreset,
  TimeOfDay,
  ViewMode,
  WeatherType,
} from '../types';

interface HudOverlayProps {
  style: HousingStyle;
  palette: PalettePreset;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  backgroundPreset: BackgroundPreset;
  audioMode: AudioMode;
  viewMode: ViewMode;
  items: InteractiveItemMeta[];
  focusedItem: InteractiveItemMeta | null;
  hoverInfo: HoverInfo | null;
  itemActive: Record<string, boolean>;
  itemCycle: Record<string, number>;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onSelectStyle: (style: HousingStyle) => void;
  onSelectPalette: (palette: PalettePreset) => void;
  onSelectTime: (time: TimeOfDay) => void;
  onSelectWeather: (weather: WeatherType) => void;
  onSelectBackground: (bg: BackgroundPreset) => void;
  onSelectAudio: (mode: AudioMode) => void;
  onSelectViewMode: (mode: ViewMode) => void;
  onFocusItem: (itemId: string) => void;
  onExitFocus: () => void;
  onToggleItem: (itemId: string) => void;
  onCycleItem: (itemId: string) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  style,
  palette,
  timeOfDay,
  weather,
  backgroundPreset,
  audioMode,
  viewMode,
  items,
  focusedItem,
  hoverInfo,
  itemActive,
  itemCycle,
  drawerOpen,
  onToggleDrawer,
  onSelectStyle,
  onSelectPalette,
  onSelectTime,
  onSelectWeather,
  onSelectBackground,
  onSelectAudio,
  onSelectViewMode,
  onFocusItem,
  onExitFocus,
  onToggleItem,
  onCycleItem,
}) => {
  const styleMeta = getStyleMeta(style);
  const focusedIsActive = focusedItem ? Boolean(itemActive[focusedItem.id]) : false;
  const focusedCycleIdx = focusedItem ? itemCycle[focusedItem.id] ?? 0 : 0;

  return (
    <>
      <div className="hud-layer">
        {/* Top Row: Brand & Environment Controls */}
        <div className="hud-row">
          <div className="glass-panel brand-card hud-interactive">
            <span
              className="brand-dot"
              style={{ backgroundColor: styleMeta.badgeColor, color: styleMeta.badgeColor }}
            />
            <div>
              <div className="brand-title">Mini Room Playground</div>
              <div className="brand-subtitle">
                {styleMeta.label} · {styleMeta.subtitle}
              </div>
            </div>
          </div>

          <div className="env-bar hud-interactive">
            {/* View Mode: Street View / Inspect Inside */}
            <div className="glass-panel seg-group" role="group" aria-label="View mode">
              <button
                className={`icon-btn ${viewMode === 'street' ? 'active' : ''}`}
                onClick={() => onSelectViewMode('street')}
                title="View full house from the street"
              >
                <Home size={14} />
                <span>Street View</span>
              </button>
              <button
                className={`icon-btn ${viewMode === 'inside' ? 'active' : ''}`}
                onClick={() => onSelectViewMode('inside')}
                title="Open house cutaway to inspect inside"
              >
                <DoorOpen size={14} />
                <span>Inspect Inside</span>
              </button>
            </div>

            {/* Time of Day */}
            <div className="glass-panel seg-group" role="group" aria-label="Time of day">
              <button
                className={`icon-btn ${timeOfDay === 'morning' ? 'active' : ''}`}
                onClick={() => onSelectTime('morning')}
                title="Morning light"
              >
                <Sunrise size={14} />
                <span>Morning</span>
              </button>
              <button
                className={`icon-btn ${timeOfDay === 'sunset' ? 'active' : ''}`}
                onClick={() => onSelectTime('sunset')}
                title="Sunset light"
              >
                <Sunset size={14} />
                <span>Sunset</span>
              </button>
              <button
                className={`icon-btn ${timeOfDay === 'night' ? 'active' : ''}`}
                onClick={() => onSelectTime('night')}
                title="Night light"
              >
                <Moon size={14} />
                <span>Night</span>
              </button>
            </div>

            {/* Weather */}
            <div className="glass-panel seg-group" role="group" aria-label="Window weather">
              <button
                className={`icon-btn ${weather === 'clear' ? 'active' : ''}`}
                onClick={() => onSelectWeather('clear')}
                title="Clear sky"
              >
                <Sun size={14} />
              </button>
              <button
                className={`icon-btn ${weather === 'rain' ? 'active' : ''}`}
                onClick={() => onSelectWeather('rain')}
                title="Rain"
              >
                <CloudRain size={14} />
              </button>
              <button
                className={`icon-btn ${weather === 'snow' ? 'active' : ''}`}
                onClick={() => onSelectWeather('snow')}
                title="Snow"
              >
                <CloudSnow size={14} />
              </button>
            </div>

            {/* Real Nature Background Selector */}
            <div className="glass-panel seg-group" role="group" aria-label="Background view">
              <button
                className={`icon-btn ${backgroundPreset === 'street' ? 'active' : ''}`}
                onClick={() => onSelectBackground('street')}
                title="Neighborhood street view"
              >
                <Building2 size={14} />
              </button>
              <button
                className={`icon-btn ${backgroundPreset === 'default' ? 'active' : ''}`}
                onClick={() => onSelectBackground('default')}
                title="Default HDRI view"
              >
                <Image size={14} />
              </button>
              <button
                className={`icon-btn ${backgroundPreset === 'seashore' ? 'active' : ''}`}
                onClick={() => onSelectBackground('seashore')}
                title="Seashore view"
              >
                <Sailboat size={14} />
              </button>
              <button
                className={`icon-btn ${backgroundPreset === 'mountain' ? 'active' : ''}`}
                onClick={() => onSelectBackground('mountain')}
                title="Mountain sky view"
              >
                <Mountain size={14} />
              </button>
              <button
                className={`icon-btn ${backgroundPreset === 'lake' ? 'active' : ''}`}
                onClick={() => onSelectBackground('lake')}
                title="Lake sunset view"
              >
                <Waves size={14} />
              </button>
            </div>

            {/* Background Audio Selector: Off / Fireplace / Music */}
            <div className="glass-panel seg-group" role="group" aria-label="Background audio">
              <button
                className={`icon-btn ${audioMode === 'off' ? 'active' : ''}`}
                onClick={() => onSelectAudio('off')}
                title="Audio off"
              >
                <VolumeX size={14} />
                <span>Off</span>
              </button>
              <button
                className={`icon-btn ${audioMode === 'fireplace' ? 'active' : ''}`}
                onClick={() => onSelectAudio('fireplace')}
                title="Crackling fireplace"
              >
                <Flame size={14} />
                <span>Fireplace</span>
              </button>
              <button
                className={`icon-btn ${audioMode === 'music' ? 'active' : ''}`}
                onClick={() => onSelectAudio('music')}
                title="Cozy ambient music"
              >
                <Music size={14} />
                <span>Music</span>
              </button>
            </div>

            {/* Palette Swatches */}
            <div className="glass-panel palette-group" role="group" aria-label="Color palette">
              <Palette size={13} style={{ opacity: 0.72, marginRight: 2 }} />
              {styleMeta.palettes.map((p) => (
                <button
                  key={p.id}
                  className={`palette-swatch ${palette.id === p.id ? 'active' : ''}`}
                  style={{ backgroundColor: p.swatch }}
                  title={p.name}
                  onClick={() => onSelectPalette(p)}
                />
              ))}
            </div>

            {/* Collapsible Item Discovery Drawer Toggle */}
            <button className="drawer-toggle" onClick={onToggleDrawer}>
              <Compass size={14} />
              <span>Items ({items.length})</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Either Style Switcher OR Focused Item Action Card */}
        <div className="hud-bottom">
          {!focusedItem && (
            <div className="glass-panel hint-pill">
              {viewMode === 'street'
                ? "Click the house or 'Inspect Inside' to explore interior · Drag to orbit street"
                : 'Drag to orbit · Scroll to zoom · Click any item to inspect'}
            </div>
          )}

          {focusedItem ? (
            <div className="glass-panel focus-card hud-interactive">
              <div className="focus-card-header">
                <div className="focus-card-title">
                  <span>{focusedItem.icon}</span>
                  <span>{focusedItem.name}</span>
                </div>
                <button className="back-btn" onClick={onExitFocus} title="Return to overview (Esc)">
                  <ArrowLeft size={13} />
                  <span>Back</span>
                </button>
              </div>
              <p className="focus-card-desc">{focusedItem.description}</p>
              <div className="focus-actions">
                <button
                  className={`action-primary ${focusedIsActive ? '' : 'inactive'}`}
                  onClick={() => onToggleItem(focusedItem.id)}
                >
                  <Power size={14} />
                  <span>
                    {focusedIsActive
                      ? focusedItem.actionLabelOn
                      : focusedItem.actionLabelOff}
                  </span>
                </button>
                {focusedItem.cycleCount &&
                  focusedItem.actionLabelOn !== focusedItem.actionLabelOff && (
                    <button
                      className="action-secondary"
                      onClick={() => onCycleItem(focusedItem.id)}
                    >
                      <RefreshCw size={13} />
                      <span>
                        {focusedItem.cycleLabels?.[focusedCycleIdx] ?? `Mode ${focusedCycleIdx + 1}`}
                      </span>
                    </button>
                  )}
                {focusedItem.cycleCount &&
                  focusedItem.actionLabelOn === focusedItem.actionLabelOff && (
                    <span style={{ fontSize: 12, color: 'var(--glass-muted)', padding: '0 4px' }}>
                      {focusedItem.cycleLabels?.[focusedCycleIdx]}
                    </span>
                  )}
              </div>
            </div>
          ) : (
            <div className="glass-panel style-switcher hud-interactive" role="tablist">
              {STYLE_LIST.map((s) => (
                <button
                  key={s.id}
                  role="tab"
                  aria-selected={style === s.id}
                  className={`style-btn ${style === s.id ? 'active' : ''}`}
                  onClick={() => onSelectStyle(s.id)}
                >
                  <span
                    className="style-btn-dot"
                    style={{ backgroundColor: s.badgeColor }}
                  />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Items Discovery Drawer */}
      {drawerOpen && (
        <aside className="glass-panel items-drawer">
          <div className="items-drawer-header">
            <span className="items-drawer-title">{styleMeta.label} Props</span>
            <button
              className="icon-btn"
              style={{ padding: 4 }}
              onClick={onToggleDrawer}
              aria-label="Close items drawer"
            >
              <X size={14} />
            </button>
          </div>
          {items.map((item) => {
            const isFocused = focusedItem?.id === item.id;
            const isOn = Boolean(itemActive[item.id]);
            return (
              <button
                key={item.id}
                className={`item-list-btn ${isFocused ? 'focused' : ''}`}
                onClick={() => onFocusItem(item.id)}
              >
                <span className="item-list-emoji">{item.icon}</span>
                <span className="item-list-name">{item.shortLabel}</span>
                <span className={`item-list-badge ${isOn ? 'on' : ''}`} />
              </button>
            );
          })}
        </aside>
      )}

      {/* Floating Hover Tooltip */}
      {hoverInfo && !focusedItem && (
        <div
          className="hover-tooltip"
          style={{ left: hoverInfo.x, top: hoverInfo.y }}
        >
          <span>{hoverInfo.item.icon}</span>
          <span>{hoverInfo.item.name}</span>
        </div>
      )}
    </>
  );
};
