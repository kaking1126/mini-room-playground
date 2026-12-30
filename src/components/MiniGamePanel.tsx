import React, { useEffect, useRef, useState } from 'react';
import { Coffee, Flame, Music, RotateCcw } from 'lucide-react';

export type MiniGameKind = 'hearth' | 'pour' | 'melody';

const HEARTH_IDS = new Set([
  'jp-irori',
  'cn-brazier',
  'kr-ondol',
  'tw-stove',
  'eu-fireplace',
  'uk-fireplace',
  'de-hearth',
  'us-fireplace',
]);
const POUR_IDS = new Set([
  'jp-kotatsu',
  'cn-tea',
  'kr-soban',
  'tw-tea',
  'eu-chair',
  'uk-tea',
  'de-table',
  'us-coffee',
]);
const MELODY_IDS = new Set([
  'jp-scroll',
  'cn-screen',
  'kr-gayageum',
  'tw-lanterns',
  'eu-gramophone',
  'eu-clock',
  'uk-clock',
  'de-clock',
  'us-turntable',
  'us-tv',
]);

export function getMiniGameForItem(itemId: string): MiniGameKind | null {
  if (HEARTH_IDS.has(itemId)) return 'hearth';
  if (POUR_IDS.has(itemId)) return 'pour';
  if (MELODY_IDS.has(itemId)) return 'melody';
  return null;
}

interface MiniGamePanelProps {
  kind: MiniGameKind;
  onPlayChime: (freq: number) => void;
  onPlayFireWhoosh: () => void;
  onScore?: (points: number) => void;
}

/** 1. Stoke the Hearth — hit the golden sweet spot with the bellows! */
const HearthGame: React.FC<{ onWhoosh: () => void; onScore?: (points: number) => void }> = ({
  onWhoosh,
  onScore,
}) => {
  const [pos, setPos] = useState(50);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState('Click inside the gold zone!');
  const dirRef = useRef(1);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPos((p) => {
        let next = p + dirRef.current * (1.8 + Math.min(streak, 8) * 0.25);
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        return next;
      });
    }, 24);
    return () => window.clearInterval(id);
  }, [streak]);

  const blow = () => {
    onWhoosh();
    if (pos >= 38 && pos <= 62) {
      const nextStreak = streak + 1;
      const pts = 10 * nextStreak;
      setStreak(nextStreak);
      setScore((s) => s + pts);
      onScore?.(pts);
      setFeedback(`Roaring! ×${nextStreak} streak (+${pts})`);
    } else if (pos >= 25 && pos <= 75) {
      setStreak(1);
      setScore((s) => s + 5);
      onScore?.(5);
      setFeedback('Warm puff! +5');
    } else {
      setStreak(0);
      setFeedback('Too weak — try center!');
    }
  };

  return (
    <div className="mg-box">
      <div className="mg-header">
        <span className="mg-title">
          <Flame size={13} /> Stoke the Hearth
        </span>
        <span className="mg-score">Score: {score}</span>
      </div>
      <div className="mg-track">
        <div className="mg-zone-gold" style={{ left: '38%', width: '24%' }} />
        <div className="mg-cursor" style={{ left: `${pos}%` }} />
      </div>
      <div className="mg-footer">
        <span className="mg-msg">{feedback}</span>
        <button className="action-primary mg-btn" onClick={blow}>
          Blow Bellows!
        </button>
      </div>
    </div>
  );
};

/** 2. Perfect Tea / Coffee Pour — hold to fill, release in the 72–88% sweet spot! */
const PourGame: React.FC<{ onChime: (freq: number) => void; onScore?: (points: number) => void }> = ({
  onChime,
  onScore,
}) => {
  const [fill, setFill] = useState(0);
  const [pouring, setPouring] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [msg, setMsg] = useState('Hold to pour to the green line!');

  useEffect(() => {
    if (!pouring) return;
    const id = window.setInterval(() => {
      setFill((f) => Math.min(100, f + 2.2));
    }, 28);
    return () => window.clearInterval(id);
  }, [pouring]);

  const stopPour = () => {
    if (!pouring) return;
    setPouring(false);
    if (fill >= 72 && fill <= 88) {
      const next = combo + 1;
      const pts = 20 * next;
      setCombo(next);
      setScore((s) => s + pts);
      onScore?.(pts);
      setMsg(`Perfect pour! (${Math.round(fill)}%) +${pts}`);
      onChime(523.25);
    } else if (fill > 88) {
      setCombo(0);
      setMsg(`Spilled! (${Math.round(fill)}%)`);
      onChime(220);
    } else {
      setCombo(0);
      setMsg(`Underfilled (${Math.round(fill)}%)`);
      onChime(293.66);
    }
  };

  return (
    <div className="mg-box">
      <div className="mg-header">
        <span className="mg-title">
          <Coffee size={13} /> Perfect Pour
        </span>
        <span className="mg-score">Score: {score}</span>
      </div>
      <div className="mg-track">
        <div className="mg-zone-green" style={{ left: '72%', width: '16%' }} />
        <div className="mg-fill" style={{ width: `${fill}%` }} />
      </div>
      <div className="mg-footer">
        <span className="mg-msg">{msg}</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="action-primary mg-btn"
            style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={() => {
              setFill(0);
              setPouring(true);
            }}
            onPointerUp={stopPour}
            onPointerCancel={stopPour}
            onPointerLeave={stopPour}
          >
            {pouring ? 'Release!' : 'Hold to Pour'}
          </button>
          <button
            className="action-secondary mg-icon-btn"
            title="Reset cup"
            onClick={() => {
              setFill(0);
              setPouring(false);
              setMsg('Hold to pour to the green line!');
            }}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>
    </div>
  );
};

const MELODY_NOTES = [
  { label: 'C', freq: 261.63, color: '#e07a5f' },
  { label: 'E', freq: 329.63, color: '#f2cc8f' },
  { label: 'G', freq: 392.0, color: '#81b29a' },
  { label: 'C+', freq: 523.25, color: '#7ea8be' },
];

/** 3. Melody Chimes — repeat the glowing pentatonic sequence! */
const MelodyGame: React.FC<{
  onChime: (freq: number) => void;
  onScore?: (points: number) => void;
}> = ({ onChime, onScore }) => {
  const [seq, setSeq] = useState<number[]>([]);
  const [playerIdx, setPlayerIdx] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [level, setLevel] = useState(0);
  const [playingSeq, setPlayingSeq] = useState(false);
  const [msg, setMsg] = useState('Press Start to hear a tune!');

  const playSequence = (targetSeq: number[]) => {
    setPlayingSeq(true);
    setMsg('Listen…');
    targetSeq.forEach((padIdx, step) => {
      window.setTimeout(() => {
        setLit(padIdx);
        onChime(MELODY_NOTES[padIdx].freq);
        window.setTimeout(() => setLit(null), 300);
        if (step === targetSeq.length - 1) {
          window.setTimeout(() => {
            setPlayingSeq(false);
            setMsg('Your turn!');
          }, 420);
        }
      }, step * 520 + 180);
    });
  };

  const startRound = () => {
    const first = [Math.floor(Math.random() * 4)];
    setSeq(first);
    setPlayerIdx(0);
    setLevel(1);
    playSequence(first);
  };

  const pressPad = (idx: number) => {
    if (playingSeq || seq.length === 0) return;
    setLit(idx);
    onChime(MELODY_NOTES[idx].freq);
    window.setTimeout(() => setLit(null), 200);

    if (idx === seq[playerIdx]) {
      if (playerIdx + 1 === seq.length) {
        const pts = 15 * seq.length;
        onScore?.(pts);
        const nextSeq = [...seq, Math.floor(Math.random() * 4)];
        setSeq(nextSeq);
        setPlayerIdx(0);
        setLevel((l) => l + 1);
        setMsg(`Nice! +${pts} · Level ${nextSeq.length}`);
        window.setTimeout(() => playSequence(nextSeq), 650);
      } else {
        setPlayerIdx(playerIdx + 1);
      }
    } else {
      setMsg('Oops! Press Start to retry.');
      setSeq([]);
      setPlayerIdx(0);
    }
  };

  return (
    <div className="mg-box">
      <div className="mg-header">
        <span className="mg-title">
          <Music size={13} /> Melody Chimes
        </span>
        <span className="mg-score">Lv. {level}</span>
      </div>
      <div className="mg-pads">
        {MELODY_NOTES.map((n, idx) => (
          <button
            key={n.label}
            className={`mg-pad ${lit === idx ? 'lit' : ''}`}
            style={{ ['--pad-col' as string]: n.color }}
            onClick={() => pressPad(idx)}
          >
            {n.label}
          </button>
        ))}
      </div>
      <div className="mg-footer">
        <span className="mg-msg">{msg}</span>
        <button className="action-primary mg-btn" onClick={startRound} disabled={playingSeq}>
          {seq.length > 0 ? 'Restart' : 'Start'}
        </button>
      </div>
    </div>
  );
};

export const MiniGamePanel: React.FC<MiniGamePanelProps> = ({
  kind,
  onPlayChime,
  onPlayFireWhoosh,
  onScore,
}) => {
  if (kind === 'hearth') return <HearthGame onWhoosh={onPlayFireWhoosh} onScore={onScore} />;
  if (kind === 'pour') return <PourGame onChime={onPlayChime} onScore={onScore} />;
  return <MelodyGame onChime={onPlayChime} onScore={onScore} />;
};
