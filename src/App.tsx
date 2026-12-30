import { useCallback, useEffect, useRef, useState } from 'react';
import { AmbientAudio } from './audio/AmbientAudio';
import { HudOverlay, type ToastMessage } from './components/HudOverlay';
import { getStyleMeta, TIME_PRESETS } from './data/styles';
import { RoomEngine, type HoverInfo } from './scene/RoomEngine';
import type {
  AudioMode,
  HousingStyle,
  InteractiveItemMeta,
  InteriorZone,
  PalettePreset,
  PerfStats,
  ViewMode,
  WeatherType,
} from './types';

const INDOOR_FIREPLACE_IDS = new Set([
  'jp-irori',
  'cn-brazier',
  'kr-ondol',
  'tw-stove',
  'eu-fireplace',
  'uk-fireplace',
  'de-hearth',
  'us-fireplace',
]);
const STYLE_HOTKEYS: HousingStyle[] = [
  'japan',
  'china',
  'korea',
  'taiwan',
  'france',
  'england',
  'germany',
  'america',
];

export default function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RoomEngine | null>(null);
  const audioRef = useRef<AmbientAudio | null>(null);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef<number[]>([]);
  const discoveredRef = useRef<Set<string>>(new Set());
  const focusedRef = useRef<InteractiveItemMeta | null>(null);
  const viewModeRef = useRef<ViewMode>('street');
  const drawerOpenRef = useRef(false);

  const [style, setStyle] = useState<HousingStyle>('japan');
  const [palette, setPalette] = useState<PalettePreset>(getStyleMeta('japan').palettes[0]);
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [audioMode, setAudioMode] = useState<AudioMode>('fireplace');
  const [viewMode, setViewMode] = useState<ViewMode>('street');
  const [interiorZone, setInteriorZone] = useState<InteriorZone>('overview');
  const [isReady, setIsReady] = useState(false);
  const [loadPercent, setLoadPercent] = useState(0);
  const [loadLabel, setLoadLabel] = useState('Initializing 3D street…');
  const [items, setItems] = useState<InteractiveItemMeta[]>([]);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [focusedItem, setFocusedItem] = useState<InteractiveItemMeta | null>(null);
  const [itemActive, setItemActive] = useState<Record<string, boolean>>({});
  const [itemCycle, setItemCycle] = useState<Record<string, number>>({});
  const [discoveredIds, setDiscoveredIds] = useState<Set<string>>(() => new Set());
  const [totalDiscoverableItems, setTotalDiscoverableItems] = useState(48);
  const [cozyScore, setCozyScore] = useState(0);
  const [perfStats, setPerfStats] = useState<PerfStats | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  focusedRef.current = focusedItem;
  viewModeRef.current = viewMode;
  drawerOpenRef.current = drawerOpen;

  const pushToast = useCallback((text: string, tone: 'default' | 'accent' = 'default') => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      toastTimersRef.current = toastTimersRef.current.filter((t) => t !== timer);
    }, 1850);
    toastTimersRef.current.push(timer);
  }, []);

  const addScore = useCallback(
    (points: number, toastText?: string, tone: 'default' | 'accent' = 'accent') => {
      if (points > 0) {
        setCozyScore((s) => s + points);
      }
      if (toastText) {
        pushToast(toastText, tone);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    return () => {
      toastTimersRef.current.forEach((t) => window.clearTimeout(t));
      toastTimersRef.current = [];
    };
  }, []);

  const handleSelectStyle = useCallback((next: HousingStyle) => {
    const firstPalette = getStyleMeta(next).palettes[0];
    setStyle(next);
    setPalette(firstPalette);
    setInteriorZone('overview');
    engineRef.current?.setStyle(next, firstPalette);
  }, []);

  const handleSelectPalette = useCallback((next: PalettePreset) => {
    setPalette(next);
    engineRef.current?.setPalette(next);
  }, []);

  const handleSelectWeather = useCallback((next: WeatherType) => {
    setWeather(next);
    engineRef.current?.setWeather(next);
  }, []);

  const handleSelectViewMode = useCallback((next: ViewMode) => {
    setViewMode(next);
    if (next === 'street') {
      setInteriorZone('overview');
    }
    engineRef.current?.setViewMode(next);
  }, []);

  const handleSelectInteriorZone = useCallback((zone: InteriorZone) => {
    setInteriorZone(zone);
    engineRef.current?.setInteriorZone(zone);
  }, []);

  const handleFocusAdjacentItem = useCallback((delta: 1 | -1) => {
    engineRef.current?.focusAdjacentItem(delta);
  }, []);

  useEffect(() => {
    if (!hostRef.current) return;
    const engine = new RoomEngine(hostRef.current, 'japan', {
      onItemsChanged: setItems,
      onHoverChange: setHoverInfo,
      onFocusChange: (item) => {
        setFocusedItem(item);
        if (item && !discoveredRef.current.has(item.id)) {
          const next = new Set(discoveredRef.current);
          next.add(item.id);
          discoveredRef.current = next;
          setDiscoveredIds(next);
          addScore(15, `Discovered ${item.name}! +15`, 'accent');
        }
      },
      onItemStateChange: (states, cycles) => {
        setItemActive(states);
        setItemCycle(cycles);
      },
      onViewModeChange: (next) => {
        setViewMode(next);
        if (next === 'street') {
          setInteriorZone('overview');
        }
      },
      onStyleChange: (next) => {
        setStyle(next);
        setPalette(getStyleMeta(next).palettes[0]);
        setInteriorZone('overview');
      },
      onLoadProgress: (pct, label) => {
        setLoadPercent(pct);
        setLoadLabel(label);
      },
      onReady: (totalItems?: number) => {
        if (typeof totalItems === 'number' && totalItems > 0) {
          setTotalDiscoverableItems(totalItems);
        }
        setIsReady(true);
      },
      onCarBeep: () => {
        audioRef.current?.playCarHorn();
        addScore(10, '+10 Beep-beep!', 'default');
      },
      onLampFlash: () => {
        addScore(5, '+5 Lamp Flash!', 'default');
      },
      onPerfStats: setPerfStats,
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [addScore]);

  useEffect(() => {
    const audio = new AmbientAudio();
    audioRef.current = audio;
    const handleFirstGesture = () => audio.unlock();
    window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Gate fireplace crackling audio so it plays ONLY when zoomed into an active indoor fireplace
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audioMode === 'music') {
      audio.setMode('music');
    } else if (audioMode === 'fireplace') {
      const inFireplace =
        focusedItem !== null &&
        INDOOR_FIREPLACE_IDS.has(focusedItem.id) &&
        Boolean(itemActive[focusedItem.id]);
      audio.setMode(inFireplace ? 'fireplace' : 'off');
    } else {
      audio.setMode('off');
    }
  }, [audioMode, focusedItem, itemActive]);

  // Keyboard shortcuts: 1-8 houses, Tab toggle view, ArrowLeft/Right cycle items, Esc back out
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      if (e.key >= '1' && e.key <= '8') {
        const targetStyle = STYLE_HOTKEYS[Number(e.key) - 1];
        if (targetStyle) {
          handleSelectStyle(targetStyle);
        }
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        handleSelectViewMode(viewModeRef.current === 'street' ? 'inside' : 'street');
        return;
      }

      if (e.key === 'ArrowLeft' && focusedRef.current) {
        e.preventDefault();
        engineRef.current?.focusAdjacentItem(-1);
        return;
      }

      if (e.key === 'ArrowRight' && focusedRef.current) {
        e.preventDefault();
        engineRef.current?.focusAdjacentItem(1);
        return;
      }

      if (e.key === 'Escape') {
        if (focusedRef.current) {
          engineRef.current?.exitFocus();
        } else if (drawerOpenRef.current) {
          setDrawerOpen(false);
        } else if (viewModeRef.current === 'inside') {
          handleSelectViewMode('street');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectStyle, handleSelectViewMode]);

  const handleSelectAudio = (next: AudioMode) => {
    setAudioMode(next);
  };

  const bgPreset = TIME_PRESETS.night;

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
              Preloading 8 two-story houses &amp; Poly Haven models…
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
        weather={weather}
        audioMode={audioMode}
        viewMode={viewMode}
        interiorZone={interiorZone}
        items={items}
        focusedItem={focusedItem}
        hoverInfo={hoverInfo}
        itemActive={itemActive}
        itemCycle={itemCycle}
        discoveredIds={discoveredIds}
        totalItemsCount={totalDiscoverableItems}
        cozyScore={cozyScore}
        perfStats={perfStats}
        toasts={toasts}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
        onSelectStyle={handleSelectStyle}
        onSelectPalette={handleSelectPalette}
        onSelectWeather={handleSelectWeather}
        onSelectAudio={handleSelectAudio}
        onSelectViewMode={handleSelectViewMode}
        onSelectInteriorZone={handleSelectInteriorZone}
        onFocusItem={(id) => engineRef.current?.focusItem(id)}
        onFocusAdjacentItem={handleFocusAdjacentItem}
        onExitFocus={() => engineRef.current?.exitFocus()}
        onToggleItem={(id) => engineRef.current?.toggleItemActive(id)}
        onCycleItem={(id) => engineRef.current?.cycleItemVariant(id)}
        onPlayChime={(freq) => audioRef.current?.playChimeNote(freq)}
        onPlayFireWhoosh={() => audioRef.current?.playFireWhoosh()}
        onScore={(pts) => addScore(pts, `+${pts} Mini-Game!`, 'accent')}
      />
    </div>
  );
}
