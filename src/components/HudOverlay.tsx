import React from 'react';
import {
  Activity,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  CloudSnow,
  Compass,
  DoorOpen,
  Flame,
  Gamepad2,
  Home,
  Music,
  Palette,
  Power,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  VolumeX,
  X,
} from 'lucide-react';
import { getStyleMeta, STYLE_LIST } from '../data/styles';
import type { HoverInfo } from '../scene/RoomEngine';
import type {
  AudioMode,
  HousingStyle,
  InteractiveItemMeta,
  InteriorZone,
  PalettePreset,
  PerfStats,
  ViewMode,
  WeatherType,
} from '../types';
import { getMiniGameForItem, MiniGamePanel } from './MiniGamePanel';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'default' | 'accent';
}

const INTERIOR_ZONES: Array<{ id: InteriorZone; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'floor1', label: '1F' },
  { id: 'floor2', label: '2F' },
  { id: 'garden', label: 'Garden' },
];

function formatTris(tris: number): string {
  if (tris >= 1000) return `${(tris / 1000).toFixed(tris >= 100000 ? 0 : 1)}k`;
  return String(tris);
}

interface HudOverlayProps {
  style: HousingStyle;
  palette: PalettePreset;
  weather: WeatherType;
  audioMode: AudioMode;
  viewMode: ViewMode;
  interiorZone: InteriorZone;
  items: InteractiveItemMeta[];
  focusedItem: InteractiveItemMeta | null;
  hoverInfo: HoverInfo | null;
  itemActive: Record<string, boolean>;
  itemCycle: Record<string, number>;
  discoveredIds: Set<string>;
  totalItemsCount: number;
  cozyScore: number;
  perfStats: PerfStats | null;
  toasts: ToastMessage[];
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onSelectStyle: (style: HousingStyle) => void;
  onSelectPalette: (palette: PalettePreset) => void;
  onSelectWeather: (weather: WeatherType) => void;
  onSelectAudio: (mode: AudioMode) => void;
  onSelectViewMode: (mode: ViewMode) => void;
  onSelectInteriorZone: (zone: InteriorZone) => void;
  onFocusItem: (itemId: string) => void;
  onFocusAdjacentItem: (delta: 1 | -1) => void;
  onExitFocus: () => void;
  onToggleItem: (itemId: string) => void;
  onCycleItem: (itemId: string) => void;
  onPlayChime: (freq: number) => void;
  onPlayFireWhoosh: () => void;
  onScore: (points: number) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  style,
  palette,
  weather,
  audioMode,
  viewMode,
  interiorZone,
  items,
  focusedItem,
  hoverInfo,
  itemActive,
  itemCycle,
  discoveredIds,
  totalItemsCount,
  cozyScore,
  perfStats,
  toasts,
  drawerOpen,
  onToggleDrawer,
  onSelectStyle,
  onSelectPalette,
  onSelectWeather,
  onSelectAudio,
  onSelectViewMode,
  onSelectInteriorZone,
  onFocusItem,
  onFocusAdjacentItem,
  onExitFocus,
  onToggleItem,
  onCycleItem,
  onPlayChime,
  onPlayFireWhoosh,
  onScore,
}) => {
  const styleMeta = getStyleMeta(style);
  const focusedIsActive = focusedItem ? Boolean(itemActive[focusedItem.id]) : false;
  const focusedCycleIdx = focusedItem ? itemCycle[focusedItem.id] ?? 0 : 0;
  const focusedIndex = focusedItem ? items.findIndex((it) => it.id === focusedItem.id) : -1;
  const miniGameKind = focusedItem ? getMiniGameForItem(focusedItem.id) : null;
  const [gameOpen, setGameOpen] = React.useState(false);
  const [perfOpen, setPerfOpen] = React.useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = React.useState(false);

  React.useEffect(() => {
    setGameOpen(false);
    setMobileControlsOpen(false);
  }, [focusedItem?.id]);

  React.useEffect(() => {
    if (drawerOpen) setMobileControlsOpen(false);
  }, [drawerOpen]);

  const discoveredCount = discoveredIds.size;
  const northStyles = STYLE_LIST.filter((s) => s.side === 'north');
  const southStyles = STYLE_LIST.filter((s) => s.side === 'south');

  return (
    <>
      {/* Subtle Top-Center Floating Toasts */}
      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite" aria-atomic="true">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast-item ${toast.tone === 'accent' ? 'accent' : ''}`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}

      <div className="hud-layer">
        {/* Top Row: Brand & Environment Controls */}
        <div className="hud-row">
          <div className="top-left-stack">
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

            {/* Street Mini-Game Progress Pill */}
            <div className="glass-panel progress-pill hud-interactive" title="Street exploration progress">
              <span className="progress-stat">
                <Compass size={12} className="progress-icon" />
                <span>
                  Discovered <strong>{discoveredCount}</strong> / {totalItemsCount}
                </span>
              </span>
              <span className="progress-divider" />
              <span className="progress-stat score">
                <Sparkles size={12} className="progress-icon-gold" />
                <strong>{cozyScore}</strong>
                <span>pts</span>
              </span>
            </div>
          </div>

          <div className="env-bar hud-interactive">
            {/* View Mode: Street View / Inspect Inside */}
            <div className="glass-panel seg-group view-mode-group" role="group" aria-label="View mode">
              <button
                className={`icon-btn ${viewMode === 'street' ? 'active' : ''}`}
                onClick={() => onSelectViewMode('street')}
                title="View full house from the street (Tab)"
              >
                <Home size={14} />
                <span>Street View</span>
              </button>
              <button
                className={`icon-btn ${viewMode === 'inside' ? 'active' : ''}`}
                onClick={() => onSelectViewMode('inside')}
                title="Open house cutaway to inspect inside (Tab)"
              >
                <DoorOpen size={14} />
                <span>Inspect Inside</span>
              </button>
            </div>

            <div className={`env-secondary-controls ${mobileControlsOpen ? 'open' : ''}`}>
              {/* Weather across whole street */}
              <div className="glass-panel seg-group" role="group" aria-label="Street weather">
                <button
                  className={`icon-btn ${weather === 'clear' ? 'active' : ''}`}
                  onClick={() => onSelectWeather('clear')}
                  title="Clear night sky"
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
                  title="Fireplace sound (plays only when zoomed into an indoor fireplace)"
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
            </div>

            {/* Mobile Controls Toggle */}
            <button
              className={`drawer-toggle mobile-controls-toggle ${mobileControlsOpen ? 'active' : ''}`}
              onClick={() => {
                if (drawerOpen) onToggleDrawer();
                setMobileControlsOpen((v) => !v);
              }}
              aria-label="Toggle controls"
              aria-expanded={mobileControlsOpen}
            >
              <SlidersHorizontal size={14} />
            </button>

            {/* Collapsible Item Discovery Drawer Toggle */}
            <button className="drawer-toggle" onClick={onToggleDrawer}>
              <Compass size={14} />
              <span className="drawer-toggle-label">Items ({items.length})</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Zone Switcher + Style Switcher OR Focused Item Action Card */}
        <div className="hud-bottom">
          {!focusedItem && (
            <div className="glass-panel hint-pill">
              {viewMode === 'street'
                ? '1–8 Houses · Tab Inspect · Honk cars & flash lamps'
                : 'Tab Street · Click any item · ←/→ Tour when zoomed'}
            </div>
          )}

          {focusedItem ? (
            <div className="glass-panel focus-card hud-interactive">
              <div className="focus-card-header">
                <div className="focus-card-title">
                  <span>{focusedItem.icon}</span>
                  <span>{focusedItem.name}</span>
                </div>
                <div className="focus-header-controls">
                  {items.length > 1 && (
                    <div className="focus-nav-group" role="group" aria-label="Tour items">
                      <button
                        className="nav-icon-btn"
                        onClick={() => onFocusAdjacentItem(-1)}
                        title="Previous item (←)"
                        aria-label="Previous item"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span className="focus-nav-count">
                        {focusedIndex + 1}/{items.length}
                      </span>
                      <button
                        className="nav-icon-btn"
                        onClick={() => onFocusAdjacentItem(1)}
                        title="Next item (→)"
                        aria-label="Next item"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                  <button
                    className="back-btn"
                    onClick={onExitFocus}
                    title="Return to overview (Esc)"
                  >
                    <ArrowLeft size={13} />
                    <span>Back</span>
                  </button>
                </div>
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
                {miniGameKind && (
                  <button
                    className={`action-secondary ${gameOpen ? 'mg-toggle-on' : ''}`}
                    onClick={() => setGameOpen((v) => !v)}
                  >
                    <Gamepad2 size={14} />
                    <span>{gameOpen ? 'Hide Game' : 'Mini-Game'}</span>
                  </button>
                )}
              </div>
              {miniGameKind && gameOpen && (
                <MiniGamePanel
                  kind={miniGameKind}
                  onPlayChime={onPlayChime}
                  onPlayFireWhoosh={onPlayFireWhoosh}
                  onScore={onScore}
                />
              )}
            </div>
          ) : (
            <div className="bottom-center-stack hud-interactive">
              {viewMode === 'inside' && (
                <div
                  className="glass-panel zone-switcher"
                  role="tablist"
                  aria-label="Interior floor zone"
                >
                  {INTERIOR_ZONES.map((z) => (
                    <button
                      key={z.id}
                      role="tab"
                      aria-selected={interiorZone === z.id}
                      className={`zone-btn ${interiorZone === z.id ? 'active' : ''}`}
                      onClick={() => onSelectInteriorZone(z.id)}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="glass-panel style-dock" role="tablist" aria-label="Street houses">
                <div className="style-row">
                  <span className="side-badge" title="North Side (Hotkeys 1–4)">
                    N
                  </span>
                  {northStyles.map((s) => {
                    const hotkey = STYLE_LIST.findIndex((item) => item.id === s.id) + 1;
                    return (
                      <button
                        key={s.id}
                        role="tab"
                        aria-selected={style === s.id}
                        className={`style-btn ${style === s.id ? 'active' : ''}`}
                        onClick={() => onSelectStyle(s.id)}
                        title={`${s.label} — North Side (${hotkey})`}
                      >
                        <span
                          className="style-btn-dot"
                          style={{ backgroundColor: s.badgeColor }}
                        />
                        <span>{s.label}</span>
                        <span className="style-hotkey">{hotkey}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="style-row">
                  <span className="side-badge south" title="South Side (Hotkeys 5–8)">
                    S
                  </span>
                  {southStyles.map((s) => {
                    const hotkey = STYLE_LIST.findIndex((item) => item.id === s.id) + 1;
                    return (
                      <button
                        key={s.id}
                        role="tab"
                        aria-selected={style === s.id}
                        className={`style-btn ${style === s.id ? 'active' : ''}`}
                        onClick={() => onSelectStyle(s.id)}
                        title={`${s.label} — South Side (${hotkey})`}
                      >
                        <span
                          className="style-btn-dot"
                          style={{ backgroundColor: s.badgeColor }}
                        />
                        <span>{s.label}</span>
                        <span className="style-hotkey">{hotkey}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Toggleable Live Perf Badge */}
          {perfStats && (
            <div className="perf-anchor hud-interactive">
              {perfOpen && (
                <div className="glass-panel perf-popover">
                  <div className="perf-row">
                    <span>Frame Rate</span>
                    <strong>{perfStats.fps} FPS</strong>
                  </div>
                  <div className="perf-row">
                    <span>Draw Calls</span>
                    <strong>{perfStats.calls}</strong>
                  </div>
                  <div className="perf-row">
                    <span>Triangles</span>
                    <strong>{perfStats.triangles.toLocaleString()}</strong>
                  </div>
                  <div className="perf-row">
                    <span>Active Lights</span>
                    <strong>{perfStats.lights}</strong>
                  </div>
                </div>
              )}
              <button
                className={`glass-panel perf-badge ${perfOpen ? 'active' : ''}`}
                onClick={() => setPerfOpen((v) => !v)}
                title="Toggle live renderer stats"
                aria-expanded={perfOpen}
              >
                <Activity size={12} />
                <span>
                  {perfStats.fps} FPS · {perfStats.lights}L · {formatTris(perfStats.triangles)} tris
                </span>
              </button>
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
            const isDiscovered = discoveredIds.has(item.id);
            return (
              <button
                key={item.id}
                className={`item-list-btn ${isFocused ? 'focused' : ''}`}
                onClick={() => {
                  onFocusItem(item.id);
                  if (window.innerWidth <= 780) onToggleDrawer();
                }}
              >
                <span className="item-list-emoji">{item.icon}</span>
                <span className="item-list-name">
                  {item.shortLabel}
                  {isDiscovered && <span className="item-discovered-dot" title="Discovered" />}
                </span>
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
