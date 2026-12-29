import { useEffect, useRef, useState } from 'react';
import { AmbientAudio } from './audio/AmbientAudio';
import { HudOverlay } from './components/HudOverlay';
import { getStyleMeta, TIME_PRESETS } from './data/styles';
import { RoomEngine, type HoverInfo } from './scene/RoomEngine';
import type {
  AudioMode,
  BackgroundPreset,
  HousingStyle,
  InteractiveItemMeta,
  PalettePreset,
  TimeOfDay,
  ViewMode,
  WeatherType,
} from './types';

export default function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RoomEngine | null>(null);
  const audioRef = useRef<AmbientAudio | null>(null);

  const [style, setStyle] = useState<HousingStyle>('japanese');
  const [palette, setPalette] = useState<PalettePreset>(getStyleMeta('japanese').palettes[0]);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [backgroundPreset, setBackgroundPreset] = useState<BackgroundPreset>('street');
  const [audioMode, setAudioMode] = useState<AudioMode>('off');
  const [viewMode, setViewMode] = useState<ViewMode>('street');
  const [isReady, setIsReady] = useState(false);
  const [loadPercent, setLoadPercent] = useState(0);
  const [loadLabel, setLoadLabel] = useState('Initializing 3D street…');
  const [items, setItems] = useState<InteractiveItemMeta[]>([]);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [focusedItem, setFocusedItem] = useState<InteractiveItemMeta | null>(null);
  const [itemActive, setItemActive] = useState<Record<string, boolean>>({});
  const [itemCycle, setItemCycle] = useState<Record<string, number>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!hostRef.current) return;
    const engine = new RoomEngine(hostRef.current, 'japanese', {
      onItemsChanged: setItems,
      onHoverChange: setHoverInfo,
      onFocusChange: setFocusedItem,
      onItemStateChange: (states, cycles) => {
        setItemActive(states);
        setItemCycle(cycles);
      },
      onViewModeChange: setViewMode,
      onStyleChange: (next) => {
        setStyle(next);
        setPalette(getStyleMeta(next).palettes[0]);
      },
      onLoadProgress: (pct, label) => {
        setLoadPercent(pct);
        setLoadLabel(label);
      },
      onReady: () => setIsReady(true),
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectStyle = (next: HousingStyle) => {
    const firstPalette = getStyleMeta(next).palettes[0];
    setStyle(next);
    setPalette(firstPalette);
    engineRef.current?.setStyle(next, firstPalette);
  };

  const handleSelectPalette = (next: PalettePreset) => {
    setPalette(next);
    engineRef.current?.setPalette(next);
  };

  const handleSelectTime = (next: TimeOfDay) => {
    setTimeOfDay(next);
    engineRef.current?.setTimeOfDay(next);
  };

  const handleSelectWeather = (next: WeatherType) => {
    setWeather(next);
    engineRef.current?.setWeather(next);
  };

  const handleSelectBackground = (next: BackgroundPreset) => {
    setBackgroundPreset(next);
    engineRef.current?.setBackgroundPreset(next);
  };

  useEffect(() => {
    const audio = new AmbientAudio();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  const handleSelectAudio = (next: AudioMode) => {
    setAudioMode(next);
    audioRef.current?.setMode(next);
  };

  const handleSelectViewMode = (next: ViewMode) => {
    setViewMode(next);
    engineRef.current?.setViewMode(next);
  };

  const bgPreset = TIME_PRESETS[timeOfDay];

  return (
    <div
      className="app-shell"
      style={{
        background: `linear-gradient(180deg, ${bgPreset.bgTop} 0%, ${bgPreset.bgBottom} 100%)`,
      }}
    >
      <div
        ref={hostRef}
        className={`canvas-host ${hoverInfo && !focusedItem ? 'hovering-item' : ''}`}
      />
      {!isReady && (
        <div className="loading-overlay" role="status" aria-live="polite">
          <div className="glass-panel loading-card">
            <div className="loading-title">Loading Neighborhood</div>
            <div className="loading-subtitle">
              Preloading 4 two-story houses &amp; Poly Haven models…
            </div>
            <div className="loading-bar-track">
              <div
                className="loading-bar-fill"
                style={{ width: `${loadPercent}%` }}
              />
            </div>
            <div className="loading-meta">
              <span>{loadLabel}</span>
              <span>{loadPercent}%</span>
            </div>
          </div>
        </div>
      )}
      <HudOverlay
        style={style}
        palette={palette}
        timeOfDay={timeOfDay}
        weather={weather}
        backgroundPreset={backgroundPreset}
        audioMode={audioMode}
        viewMode={viewMode}
        items={items}
        focusedItem={focusedItem}
        hoverInfo={hoverInfo}
        itemActive={itemActive}
        itemCycle={itemCycle}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
        onSelectStyle={handleSelectStyle}
        onSelectPalette={handleSelectPalette}
        onSelectTime={handleSelectTime}
        onSelectWeather={handleSelectWeather}
        onSelectBackground={handleSelectBackground}
        onSelectAudio={handleSelectAudio}
        onSelectViewMode={handleSelectViewMode}
        onFocusItem={(id) => engineRef.current?.focusItem(id)}
        onExitFocus={() => engineRef.current?.exitFocus()}
        onToggleItem={(id) => engineRef.current?.toggleItemActive(id)}
        onCycleItem={(id) => engineRef.current?.cycleItemVariant(id)}
      />
    </div>
  );
}
