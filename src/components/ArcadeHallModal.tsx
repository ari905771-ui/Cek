import { useState } from 'react';
import { Coins, Dices, RotateCw, ShieldAlert, Sparkles, X } from 'lucide-react';
import { audioEngine } from '../game/audio';
import type { PlayerSaveData } from '../game/types';

interface ArcadeHallModalProps {
  save: PlayerSaveData;
  onUpdateSave: (next: PlayerSaveData) => void;
  onArcadePlayed: () => void;
  onClose: () => void;
}

const MAHJONG_SYMBOLS = [
  { glyph: '🀄', label: 'Naga', bg: 'bg-rose-900/90 border-rose-400/60', mult: 4 },
  { glyph: '🀅', label: 'Giok', bg: 'bg-emerald-900/90 border-emerald-400/60', mult: 3 },
  { glyph: '🀆', label: 'Putih', bg: 'bg-slate-800 border-sky-300/60', mult: 2.5 },
  { glyph: '🀇', label: 'Koin I', bg: 'bg-amber-900/85 border-amber-400/60', mult: 2 },
  { glyph: '🀈', label: 'Koin II', bg: 'bg-indigo-900/85 border-indigo-400/60', mult: 2 },
  { glyph: '⭐', label: 'SCATTER', bg: 'bg-yellow-500/35 border-yellow-300', mult: 6 },
];

const WHEEL_PRIZES = [
  { label: '+100 Koin', coins: 100, color: 'border-sky-400 bg-sky-500/20 text-sky-200' },
  { label: '+250 Koin', coins: 250, color: 'border-emerald-400 bg-emerald-500/20 text-emerald-200' },
  { label: '+50 Koin', coins: 50, color: 'border-slate-400 bg-slate-700/60 text-slate-200' },
  { label: '+500 Koin!', coins: 500, color: 'border-amber-400 bg-amber-500/25 text-amber-200' },
  { label: '+150 Koin', coins: 150, color: 'border-purple-400 bg-purple-500/20 text-purple-200' },
  { label: 'JACKPOT +800!', coins: 800, color: 'border-yellow-300 bg-yellow-400/30 text-yellow-100' },
];

function randomTile() {
  const r = Math.random();
  if (r < 0.14) return 5; // Scatter star
  if (r < 0.28) return 0; // Red dragon
  if (r < 0.45) return 1; // Green jade
  if (r < 0.63) return 2;
  if (r < 0.81) return 3;
  return 4;
}

export function ArcadeHallModal({ save, onUpdateSave, onArcadePlayed, onClose }: ArcadeHallModalProps) {
  const [tab, setTab] = useState<'mahjong' | 'wheel' | 'dice'>('mahjong');
  const [bet, setBet] = useState<50 | 100 | 200>(50);
  const [spinning, setSpinning] = useState(false);
  const [freeSpins, setFreeSpins] = useState(0);
  const [grid, setGrid] = useState<number[]>(() => Array.from({ length: 12 }, randomTile));
  const [msg, setMsg] = useState('Putar ubin Mahjong! 3+ ⭐ SCATTER = Bonus Free Spin!');
  const [wheelIdx, setWheelIdx] = useState<number | null>(null);
  const [diceVal, setDiceVal] = useState<[number, number]>([3, 4]);
  const [dicePick, setDicePick] = useState<'kecil' | 'besar' | 'kembar'>('besar');

  const spinMahjong = () => {
    if (spinning) return;
    audioEngine.unlock();
    const isFree = freeSpins > 0;
    if (!isFree && save.coins < bet) {
      audioEngine.playHit();
      setMsg('Koin game kurang! Ambil koin di kota atau putar Roda Hoki gratis.');
      return;
    }

    setSpinning(true);
    const startCoins = isFree ? save.coins : save.coins - bet;
    const nextFree = isFree ? freeSpins - 1 : freeSpins;
    audioEngine.playTileMatch();

    window.setTimeout(() => {
      const nextGrid = Array.from({ length: 12 }, randomTile);
      setGrid(nextGrid);

      const counts = [0, 0, 0, 0, 0, 0];
      nextGrid.forEach((idx) => {
        counts[idx] += 1;
      });

      const scatterCount = counts[5];
      let payout = 0;
      let addedFree = 0;

      counts.forEach((cnt, idx) => {
        if (idx === 5) return;
        if (cnt >= 4) payout += Math.round(bet * MAHJONG_SYMBOLS[idx].mult * (cnt >= 5 ? 1.8 : 1));
      });
      if (scatterCount >= 3) {
        addedFree = 3;
        payout += bet * 4;
        audioEngine.playScatterWin();
        setMsg(`SCATTER ${scatterCount}x! +${payout} Koin & +3 Free Spin!`);
      } else if (payout > 0) {
        audioEngine.playReward();
        setMsg(`COMBO MAHJONG! Menang +${payout} Koin Game!`);
      } else {
        setMsg('Belum cocok — coba putar lagi!');
      }

      setFreeSpins(nextFree + addedFree);
      onUpdateSave({
        ...save,
        coins: startCoins + payout,
        totalCoinsEarned: save.totalCoinsEarned + payout,
      });
      onArcadePlayed();
      setSpinning(false);
    }, 340);
  };

  const spinWheel = () => {
    if (spinning) return;
    audioEngine.unlock();
    const cost = 50;
    if (save.coins < cost) {
      // Friendly free rescue bonus so players can always enjoy arcade fun!
      audioEngine.playCoin();
      onUpdateSave({ ...save, coins: save.coins + 100 });
      setMsg('Bonus hiburan gratis +100 koin game!');
      return;
    }
    setSpinning(true);
    audioEngine.playTileMatch();
    window.setTimeout(() => {
      const picked = Math.floor(Math.random() * WHEEL_PRIZES.length);
      const prize = WHEEL_PRIZES[picked];
      setWheelIdx(picked);
      audioEngine.playReward();
      setMsg(`Roda Hoki berhenti di ${prize.label}!`);
      onUpdateSave({
        ...save,
        coins: save.coins - cost + prize.coins,
        totalCoinsEarned: save.totalCoinsEarned + prize.coins,
      });
      onArcadePlayed();
      setSpinning(false);
    }, 420);
  };

  const rollDice = () => {
    if (spinning) return;
    audioEngine.unlock();
    if (save.coins < bet) {
      audioEngine.playHit();
      setMsg('Koin game kurang! Kumpulkan koin di jalan kota.');
      return;
    }
    setSpinning(true);
    audioEngine.playTileMatch();
    window.setTimeout(() => {
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      setDiceVal([d1, d2]);
      const sum = d1 + d2;
      const isDouble = d1 === d2;
      let win = 0;
      if (dicePick === 'kembar' && isDouble) win = bet * 4;
      else if (dicePick === 'kecil' && sum <= 6) win = bet * 2;
      else if (dicePick === 'besar' && sum >= 8) win = bet * 2;

      if (win > 0) {
        audioEngine.playScatterWin();
        setMsg(`Dadu ${d1}+${d2}=${sum}! Tebakan tepat +${win} Koin!`);
      } else {
        setMsg(`Dadu ${d1}+${d2}=${sum}. Coba tebak lagi!`);
      }
      onUpdateSave({
        ...save,
        coins: save.coins - bet + win,
        totalCoinsEarned: save.totalCoinsEarned + win,
      });
      onArcadePlayed();
      setSpinning(false);
    }, 320);
  };

  return (
    <div className="absolute inset-0 z-40 overflow-y-auto bg-slate-950/88 p-2 backdrop-blur-sm sm:p-4">
      <div className="mx-auto flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-emerald-400/50 bg-[#071815] shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-emerald-400/20 bg-emerald-950/90 px-3 py-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-xs font-black text-amber-300 sm:text-sm">
                ARCADE MAHJONG &amp; SCATTER
              </h2>
              <p className="flex items-center gap-1 text-[9px] font-bold text-emerald-200 sm:text-[10px]">
                <ShieldAlert className="h-3 w-3 text-emerald-400" />
                Koin Game Saja — Hiburan Gratis (Tanpa Uang Asli)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="font-mono-num flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-xs font-black text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              {save.coins.toLocaleString('id-ID')}
            </div>
            <button
              type="button"
              onClick={() => {
                audioEngine.playButtonClick();
                onClose();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-950/50 px-3 py-1.5">
          <div className="flex items-center gap-1">
            {[
              { id: 'mahjong' as const, label: 'Mahjong Scatter', icon: Sparkles },
              { id: 'wheel' as const, label: 'Roda Hoki', icon: RotateCw },
              { id: 'dice' as const, label: 'Dadu Arcade', icon: Dices },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playButtonClick();
                    setTab(t.id);
                  }}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-black transition ${
                    tab === t.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {tab !== 'wheel' && (
            <div className="flex items-center gap-1">
              <span className="hidden text-[10px] text-slate-400 sm:inline">Koin:</span>
              {([50, 100, 200] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBet(b)}
                  className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-black ${
                    bet === b ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2.5 sm:p-3">
          <div className="rounded-lg border border-amber-400/25 bg-slate-950/75 px-3 py-1.5 text-center text-[11px] font-extrabold text-amber-200">
            {msg}
          </div>

          {tab === 'mahjong' && (
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-stretch sm:gap-3">
              <div className="grid flex-1 grid-cols-4 gap-1.5">
                {grid.map((tileIdx, i) => {
                  const tile = MAHJONG_SYMBOLS[tileIdx];
                  return (
                    <div
                      key={i}
                      className={`flex h-12 flex-col items-center justify-center rounded-xl border-2 shadow-inner transition sm:h-14 ${
                        tile.bg
                      } ${spinning ? 'scale-95 opacity-60' : 'scale-100'}`}
                    >
                      <span className="text-xl leading-none sm:text-2xl">{tile.glyph}</span>
                      <span className="text-[8px] font-black uppercase text-white/90">{tile.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex w-full shrink-0 flex-row items-center justify-center gap-2 sm:w-36 sm:flex-col">
                <div className="rounded-xl border border-yellow-400/35 bg-yellow-400/10 px-3 py-1.5 text-center">
                  <div className="text-[9px] font-bold uppercase text-yellow-200">Free Spin</div>
                  <div className="font-mono-num text-lg font-black text-yellow-300">{freeSpins}</div>
                </div>
                <button
                  type="button"
                  disabled={spinning}
                  onClick={spinMahjong}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-3 text-xs font-black text-slate-950 shadow-lg active:scale-95 disabled:opacity-60 sm:w-full"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{freeSpins > 0 ? 'SPIN GRATIS' : `PUTAR (${bet})`}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'wheel' && (
            <div className="flex flex-col items-center gap-2.5 sm:flex-row">
              <div className="grid flex-1 grid-cols-3 gap-1.5">
                {WHEEL_PRIZES.map((p, idx) => (
                  <div
                    key={idx}
                    className={`flex h-14 items-center justify-center rounded-xl border-2 text-center text-xs font-black transition ${
                      p.color
                    } ${wheelIdx === idx ? 'scale-105 ring-2 ring-white' : 'opacity-85'}`}
                  >
                    {p.label}
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={spinning}
                onClick={spinWheel}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-300 px-5 py-3 text-xs font-black text-slate-950 shadow-lg active:scale-95 sm:h-28 sm:w-36 sm:flex-col"
              >
                <RotateCw className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
                <span>PUTAR RODA (50)</span>
              </button>
            </div>
          )}

          {tab === 'dice' && (
            <div className="flex flex-col items-center gap-2.5 sm:flex-row sm:justify-between">
              <div className="flex items-center gap-3">
                {diceVal.map((val, idx) => (
                  <div
                    key={idx}
                    className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-300 bg-white font-mono-num text-3xl font-black text-slate-900 shadow-lg ${
                      spinning ? 'animate-bounce' : ''
                    }`}
                  >
                    {val}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {[
                  { id: 'kecil' as const, label: 'Kecil (≤6) x2' },
                  { id: 'besar' as const, label: 'Besar (≥8) x2' },
                  { id: 'kembar' as const, label: 'Kembar x4' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDicePick(opt.id)}
                    className={`rounded-xl border px-3 py-2 text-[11px] font-black ${
                      dicePick === opt.id
                        ? 'border-amber-400 bg-amber-400 text-slate-950'
                        : 'border-white/15 bg-slate-800 text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={spinning}
                  onClick={rollDice}
                  className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-slate-950 active:scale-95"
                >
                  Lempar ({bet})
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
