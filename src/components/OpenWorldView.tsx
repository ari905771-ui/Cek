import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bike,
  Car,
  CheckCircle2,
  Coins,
  Crosshair,
  Dumbbell,
  Flame,
  Footprints,
  Gauge,
  Heart,
  Home,
  Plane,
  RotateCcw,
  Shirt,
  SkipForward,
  Smile,
  Sparkles,
  Target,
  Users,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ArcadeHallModal } from './ArcadeHallModal';
import { ClothingShopModal } from './ClothingShopModal';
import { audioEngine } from '../game/audio';
import { OpenWorldCityEngine, type OpenWorldHudSnapshot } from '../game/openWorldEngine';
import {
  WORLD_EMOTES,
  type NetworkMode,
  type PlayerSaveData,
  type WorldPlayerState,
  type WorldVehicleKind,
} from '../game/types';

interface OpenWorldViewProps {
  save: PlayerSaveData;
  networkMode: NetworkMode;
  localPlayerId: string;
  worldPeers: WorldPlayerState[];
  worldConnected: boolean;
  onUpdateSave: (next: PlayerSaveData) => void;
  onToggleNetworkMode: () => void;
  onCoinEarned: (coinsDelta: number, xpDelta: number) => void;
  onBroadcastState: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    vehicle: WorldVehicleKind;
    action: 'idle' | 'run' | 'jump' | 'dance' | 'drive';
    coins: number;
  }) => void;
  onBroadcastEmote: (emoji: string, isDance: boolean) => void;
  onExitToMenu: () => void;
}

export function OpenWorldView({
  save,
  networkMode,
  localPlayerId,
  worldPeers,
  worldConnected,
  onUpdateSave,
  onToggleNetworkMode,
  onCoinEarned,
  onBroadcastState,
  onBroadcastEmote,
  onExitToMenu,
}: OpenWorldViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OpenWorldCityEngine | null>(null);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [missionOpen, setMissionOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [hud, setHud] = useState<OpenWorldHudSnapshot>({
    vehicle: 'foot',
    districtName: 'Grove Street',
    speedKmh: 0,
    altitudeM: 0,
    coinsCollected: 0,
    nearbyVehicle: null,
    nearBuilding: null,
    activeEmote: '',
    playerX: 0,
    playerZ: 68,
    playerYaw: Math.PI,
    onlineCount: 1,
    fps: 60,
    isSpiderMode: false,
    playerHp: 100,
    playerMaxHp: 100,
    heroLevel: 1,
    heroPower: 25,
    cutscenePhase: 'intro',
    cutsceneCaption: '',
    missionStep: 0,
    missionTitle: 'Misi 1: Toko Baju',
    missionHint: 'Ikuti panah emas ke TOKO BAJU & coba ganti skin!',
    trainingHits: 0,
    bossHp: 500,
    bossMaxHp: 500,
    bossDefeated: false,
    nearBoss: false,
    radarVehicles: [],
    radarPeers: [],
    radarMission: null,
  });

  const onCoinRef = useRef(onCoinEarned);
  onCoinRef.current = onCoinEarned;
  const onStateRef = useRef(onBroadcastState);
  onStateRef.current = onBroadcastState;
  const onEmoteRef = useRef(onBroadcastEmote);
  onEmoteRef.current = onBroadcastEmote;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new OpenWorldCityEngine(el, save, localPlayerId, {
      onHudUpdate: (snap) => setHud(snap),
      onCoinEarned: (c, xp) => onCoinRef.current(c, xp),
      onBroadcastState: (st) => onStateRef.current(st),
      onBroadcastEmote: (em, dance) => onEmoteRef.current(em, dance),
      onEventToast: (msg) => {
        setToastMsg(msg);
        window.setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3400);
      },
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.updatePeers(networkMode === 'online' ? worldPeers : []);
    }
  }, [worldPeers, networkMode]);

  const openShop = () => {
    audioEngine.unlock();
    audioEngine.playButtonClick();
    setArcadeOpen(false);
    setMissionOpen(false);
    setEmoteOpen(false);
    setShopOpen(true);
    engineRef.current?.notifyShopOpened();
  };

  const openArcade = () => {
    audioEngine.unlock();
    audioEngine.playButtonClick();
    setShopOpen(false);
    setMissionOpen(false);
    setEmoteOpen(false);
    setArcadeOpen(true);
  };

  const toRadarPct = (coord: number) => Math.max(4, Math.min(96, ((coord + 200) / 400) * 100));

  const vehicleButtons: Array<{ kind: WorldVehicleKind; label: string; icon: typeof Car }> = [
    { kind: 'foot', label: 'Kaki', icon: Footprints },
    { kind: 'car', label: 'Mobil', icon: Car },
    { kind: 'cross', label: 'Cross', icon: Bike },
    { kind: 'plane', label: 'Pesawat', icon: Plane },
  ];

  const isCutscene = hud.cutscenePhase !== 'done';

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-900 select-none">
      <div ref={containerRef} className="h-full w-full touch-none" />

      {/* EVENT TOAST */}
      {toastMsg && (
        <div className="pointer-events-none absolute left-1/2 top-24 z-30 -translate-x-1/2 rounded-xl border border-amber-400/60 bg-slate-950/92 px-3.5 py-1.5 text-center text-xs font-extrabold text-amber-200 shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* OPENING SPIDER-BITE CUTSCENE SUBTITLE & SKIP */}
      {isCutscene && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-3 sm:bottom-5">
          <div className="max-w-xl rounded-2xl border-2 border-amber-400/70 bg-slate-950/92 px-4 py-2.5 text-center shadow-2xl">
            <div className="mb-0.5 text-[10px] font-black uppercase tracking-wider text-sky-300">
              {hud.cutscenePhase === 'intro'
                ? 'Awal Cerita Kota 3D'
                : hud.cutscenePhase === 'spider_drop'
                  ? 'Gigitan Laba-Laba Misterius!'
                  : hud.cutscenePhase === 'bite_cough'
                    ? 'Batuk & Reaksi Kekuatan...'
                    : 'Transformasi Spider-Hero!'}
            </div>
            <p className="font-display text-sm font-black text-white sm:text-base">{hud.cutsceneCaption}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playButtonClick();
              engineRef.current?.skipCutscene();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 shadow-lg active:scale-95"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span>Lewati &amp; Langsung Main</span>
          </button>
        </div>
      )}

      {/* TOP BAR (All buttons labeled clearly, zero overlap on short landscape phones!) */}
      {!isCutscene && (
        <>
          <div className="pointer-events-none absolute inset-x-2 top-1.5 z-20 flex flex-wrap items-start justify-between gap-1.5 sm:inset-x-3 sm:top-2">
            {/* TOP LEFT: Stats + Labeled Vehicle & Spider Buttons */}
            <div className="flex flex-col gap-1">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1">
                {vehicleButtons.map((btn) => {
                  const Icon = btn.icon;
                  const active = hud.vehicle === btn.kind;
                  return (
                    <button
                      key={btn.kind}
                      type="button"
                      onClick={() => {
                        audioEngine.unlock();
                        audioEngine.playButtonClick();
                        engineRef.current?.setVehicle(btn.kind);
                      }}
                      className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-black transition sm:h-8 sm:px-2.5 sm:text-[11px] ${
                        active
                          ? 'border-amber-300 bg-amber-400 text-slate-950'
                          : 'border-white/20 bg-slate-950/85 text-slate-100 hover:bg-slate-900'
                      }`}
                    >
                      <Icon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                      <span>{btn.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playButtonClick();
                    engineRef.current?.toggleSpiderMode();
                  }}
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-black transition sm:h-8 sm:px-2.5 sm:text-[11px] ${
                    hud.isSpiderMode
                      ? 'border-rose-300 bg-gradient-to-r from-red-600 to-blue-600 text-white'
                      : 'border-rose-400/50 bg-slate-950/85 text-rose-200 hover:bg-rose-950'
                  }`}
                >
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>Spider</span>
                </button>
              </div>

              {/* Compact Info Pill */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 py-1 text-[10px] text-white sm:text-[11px]">
                <span className="font-display font-extrabold text-amber-300">{hud.districtName}</span>
                <span className="font-mono-num flex items-center gap-0.5 font-bold text-rose-300">
                  <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                  {hud.playerHp}
                </span>
                <span className="font-mono-num flex items-center gap-0.5 font-bold text-emerald-400">
                  <Gauge className="h-3 w-3" />
                  {hud.speedKmh}
                </span>
                <span className="font-mono-num flex items-center gap-0.5 font-bold text-amber-400">
                  <Coins className="h-3 w-3" />
                  {save.coins.toLocaleString('id-ID')}
                </span>
                <span className="hidden items-center gap-0.5 font-bold text-sky-300 md:flex">
                  Lv.{hud.heroLevel} · Pwr {hud.heroPower}
                </span>
                {networkMode === 'online' && (
                  <span className="flex items-center gap-0.5 font-bold text-sky-300">
                    <Users className="h-3 w-3" />
                    {hud.onlineCount}
                  </span>
                )}
              </div>
            </div>

            {/* TOP RIGHT: Labeled Action Buttons + Compact Radar */}
            <div className="flex flex-col items-end gap-1">
              <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={openShop}
                  className="flex h-7 items-center gap-1 rounded-lg border border-pink-400/50 bg-pink-950/85 px-2 text-[10px] font-black text-pink-100 hover:bg-pink-900 sm:h-8 sm:px-2.5 sm:text-[11px]"
                >
                  <Shirt className="h-3 w-3 text-pink-300" />
                  <span>Baju</span>
                </button>
                <button
                  type="button"
                  onClick={openArcade}
                  className="flex h-7 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-950/85 px-2 text-[10px] font-black text-emerald-100 hover:bg-emerald-900 sm:h-8 sm:px-2.5 sm:text-[11px]"
                >
                  <Sparkles className="h-3 w-3 text-emerald-300" />
                  <span>Arcade</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playButtonClick();
                    setEmoteOpen(false);
                    setMissionOpen((v) => !v);
                  }}
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-black sm:h-8 sm:px-2.5 sm:text-[11px] ${
                    missionOpen
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-amber-400/50 bg-slate-950/85 text-amber-200'
                  }`}
                >
                  <Target className="h-3 w-3" />
                  <span>Misi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playButtonClick();
                    setMissionOpen(false);
                    setEmoteOpen((o) => !o);
                  }}
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-black sm:h-8 sm:px-2.5 sm:text-[11px] ${
                    emoteOpen
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-white/20 bg-slate-950/85 text-amber-300'
                  }`}
                >
                  <Smile className="h-3 w-3" />
                  <span>Emoji</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playButtonClick();
                    onToggleNetworkMode();
                  }}
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-black uppercase sm:h-8 sm:text-[10px] ${
                    networkMode === 'online'
                      ? worldConnected
                        ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-200'
                        : 'border-amber-400/60 bg-amber-500/25 text-amber-200'
                      : 'border-slate-500 bg-slate-900/90 text-slate-300'
                  }`}
                >
                  {networkMode === 'online' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  <span className="hidden sm:inline">{networkMode === 'online' ? 'Online' : 'Offline'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playButtonClick();
                    onExitToMenu();
                  }}
                  className="flex h-7 items-center gap-1 rounded-lg border border-white/20 bg-slate-950/85 px-2 text-[10px] font-black text-white hover:bg-slate-800 sm:h-8 sm:px-2.5 sm:text-[11px]"
                >
                  <Home className="h-3 w-3" />
                  <span>Menu</span>
                </button>
              </div>

              {/* Compact Radar Map */}
              <div className="relative h-16 w-16 overflow-hidden rounded-xl border-2 border-white/25 bg-emerald-900/90 shadow-lg sm:h-20 sm:w-20">
                <div className="absolute inset-y-0 left-0 w-[26%] bg-sky-600/85" />
                <div className="absolute inset-y-0 left-[22%] w-[10%] bg-amber-300/80" />
                <div className="absolute inset-y-0 left-[48%] w-[5%] bg-slate-700" />
                <div className="absolute inset-x-0 top-[48%] h-[5%] bg-slate-700" />
                {hud.radarMission && (
                  <div
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-yellow-300"
                    style={{ left: `${toRadarPct(hud.radarMission.x)}%`, top: `${toRadarPct(hud.radarMission.z)}%` }}
                  />
                )}
                {hud.radarVehicles.map((v, i) => (
                  <div
                    key={i}
                    className={`absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-sm ${
                      v.kind === 'car' ? 'bg-sky-300' : v.kind === 'cross' ? 'bg-orange-400' : 'bg-yellow-300'
                    }`}
                    style={{ left: `${toRadarPct(v.x)}%`, top: `${toRadarPct(v.z)}%` }}
                  />
                ))}
                {hud.radarPeers.map((p, i) => (
                  <div
                    key={i}
                    className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fuchsia-400 ring-1 ring-white"
                    style={{ left: `${toRadarPct(p.x)}%`, top: `${toRadarPct(p.z)}%` }}
                  />
                ))}
                <div
                  className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-amber-400"
                  style={{ left: `${toRadarPct(hud.playerX)}%`, top: `${toRadarPct(hud.playerZ)}%` }}
                />
              </div>
            </div>
          </div>

          {/* ACTIVE MISSION GUIDANCE OR DRAGON BOSS HP BAR */}
          <div className="pointer-events-none absolute left-1/2 top-11 z-10 flex -translate-x-1/2 flex-col items-center gap-1 sm:top-12">
            {hud.nearBoss && !hud.bossDefeated ? (
              <div className="w-56 rounded-xl border border-rose-400/70 bg-slate-950/90 px-3 py-1.5 shadow-xl sm:w-64">
                <div className="flex items-center justify-between text-[10px] font-black text-rose-300">
                  <span className="flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5 text-orange-400" />
                    MASTER NAGA ROBLOX
                  </span>
                  <span className="font-mono-num">
                    {hud.bossHp}/{hud.bossMaxHp}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-red-600 to-amber-400 transition-all"
                    style={{ width: `${Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-400/40 bg-slate-950/82 px-3 py-1 text-center shadow-lg">
                <span className="text-[10px] font-black text-amber-300">{hud.missionTitle}: </span>
                <span className="text-[10px] font-semibold text-slate-200">{hud.missionHint}</span>
              </div>
            )}
          </div>

          {/* MISSION & TUTORIAL PANEL */}
          {missionOpen && (
            <div className="pointer-events-auto absolute right-2 top-20 z-30 w-64 rounded-2xl border border-amber-400/50 bg-slate-950/95 p-3 shadow-2xl sm:right-3 sm:w-72">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-black text-amber-300">Daftar Misi &amp; Tutorial</h3>
                <button type="button" onClick={() => setMissionOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1.5 text-[11px]">
                {[
                  { step: 0, label: 'Kunjungi Toko Baju & coba skin', reward: '+150' },
                  { step: 1, label: `Latihan Dojo (${hud.trainingHits}/3 Jaring)`, reward: '+Power' },
                  { step: 2, label: 'Main Arcade Mahjong (Koin Game)', reward: '+200' },
                  { step: 3, label: 'Kalahkan Bos Master Naga Roblox', reward: '+1000' },
                ].map((m) => {
                  const done = hud.missionStep > m.step || (m.step === 3 && hud.bossDefeated);
                  return (
                    <div
                      key={m.step}
                      className={`flex items-center justify-between rounded-lg border px-2 py-1.5 ${
                        done
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/10 bg-slate-900 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className={`h-3.5 w-3.5 ${done ? 'text-emerald-400' : 'text-slate-600'}`} />
                        <span>{m.label}</span>
                      </span>
                      <span className="text-[9px] font-black text-amber-300">{m.reward}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMissionOpen(false);
                    engineRef.current?.replayCutscene();
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-sky-500/25 px-2 py-1.5 text-[10px] font-black text-sky-200 hover:bg-sky-500/35"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Ulang Cutscene</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMissionOpen(false);
                    engineRef.current?.respawnDragonBoss();
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-500/25 px-2 py-1.5 text-[10px] font-black text-rose-200 hover:bg-rose-500/35"
                >
                  <Flame className="h-3 w-3" />
                  <span>Spawn Naga</span>
                </button>
              </div>
            </div>
          )}

          {/* EMOJI PICKER */}
          {emoteOpen && (
            <div className="pointer-events-auto absolute left-1/2 top-20 z-30 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-400/50 bg-slate-950/95 p-2 shadow-2xl">
              {WORLD_EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => {
                    engineRef.current?.triggerEmote(em.emoji, Boolean(em.isDance));
                    setEmoteOpen(false);
                  }}
                  className="flex flex-col items-center rounded-xl border border-white/10 bg-slate-900 px-2.5 py-1.5 transition hover:border-amber-400 active:scale-95"
                >
                  <span className="text-xl leading-none">{em.emoji}</span>
                  <span className="mt-0.5 text-[9px] font-bold text-slate-300">{em.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setEmoteOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* CONTEXTUAL PROMPTS: VEHICLE / BUILDING */}
          <div className="pointer-events-none absolute bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
            {hud.vehicle === 'foot' && hud.nearbyVehicle && (
              <button
                type="button"
                onClick={() => engineRef.current?.enterOrExitNearbyVehicle()}
                className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-amber-400 bg-slate-950/90 px-4 py-1.5 text-xs font-extrabold text-amber-300 shadow-xl"
              >
                {hud.nearbyVehicle === 'car' ? (
                  <Car className="h-4 w-4" />
                ) : hud.nearbyVehicle === 'cross' ? (
                  <Bike className="h-4 w-4" />
                ) : (
                  <Plane className="h-4 w-4" />
                )}
                <span>
                  Naik {hud.nearbyVehicle === 'car' ? 'Mobil' : hud.nearbyVehicle === 'cross' ? 'Cross' : 'Pesawat'} (E)
                </span>
              </button>
            )}
            {hud.nearBuilding === 'shop' && (
              <button
                type="button"
                onClick={openShop}
                className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-pink-400 bg-pink-950/95 px-4 py-1.5 text-xs font-black text-pink-100 shadow-xl"
              >
                <Shirt className="h-4 w-4 text-amber-300" />
                <span>Buka Toko Baju &amp; Skin</span>
              </button>
            )}
            {hud.nearBuilding === 'arcade' && (
              <button
                type="button"
                onClick={openArcade}
                className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-emerald-400 bg-emerald-950/95 px-4 py-1.5 text-xs font-black text-emerald-100 shadow-xl"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>Main Arcade Mahjong</span>
              </button>
            )}
            {hud.nearBuilding === 'dojo' && (
              <button
                type="button"
                onClick={() => engineRef.current?.triggerWebAttack()}
                className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-orange-400 bg-orange-950/95 px-4 py-1.5 text-xs font-black text-orange-100 shadow-xl"
              >
                <Dumbbell className="h-4 w-4 text-amber-300" />
                <span>Latih Tembak Dummy!</span>
              </button>
            )}
          </div>

          {/* BOTTOM CONTROLS */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-2.5 sm:p-4">
            {hud.vehicle === 'foot' ? (
              <div className="pointer-events-auto grid grid-cols-3 gap-1">
                <div />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ moveZ: -1 })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ moveZ: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ moveZ: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ moveZ: 0 })}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-slate-950/75 text-white active:bg-sky-500/40"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
                <div />
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ moveX: -1 })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ moveX: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ moveX: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ moveX: 0 })}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-slate-950/75 text-white active:bg-sky-500/40"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ moveZ: 1 })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ moveZ: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ moveZ: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ moveZ: 0 })}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-slate-950/75 text-white active:bg-sky-500/40"
                >
                  <ArrowDown className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ moveX: 1 })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ moveX: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ moveX: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ moveX: 0 })}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-slate-950/75 text-white active:bg-sky-500/40"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="pointer-events-auto flex gap-2">
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ steer: -1 })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ steer: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ steer: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ steer: 0 })}
                  className="flex h-13 w-13 items-center justify-center rounded-2xl border border-white/25 bg-slate-950/75 text-white active:bg-sky-500/40"
                >
                  <ArrowLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ steer: 1 })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ steer: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ steer: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ steer: 0 })}
                  className="flex h-13 w-13 items-center justify-center rounded-2xl border border-white/25 bg-slate-950/75 text-white active:bg-sky-500/40"
                >
                  <ArrowRight className="h-6 w-6" />
                </button>
              </div>
            )}

            {hud.vehicle === 'foot' ? (
              <div className="pointer-events-auto flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerEmote('💃', true)}
                  className="flex h-12 flex-col items-center justify-center rounded-2xl border border-pink-400/55 bg-pink-500/25 px-3 text-white active:scale-95"
                >
                  <span className="text-lg leading-none">💃</span>
                  <span className="text-[9px] font-extrabold">Joget</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.triggerWebAttack()}
                  className="flex h-14 w-16 flex-col items-center justify-center rounded-2xl border border-rose-400/70 bg-gradient-to-br from-red-600/80 to-blue-600/80 text-white shadow-lg active:scale-95"
                >
                  <Crosshair className="h-5 w-5 text-white" />
                  <span className="text-[10px] font-black uppercase">Jaring</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.triggerJumpOrHorn()}
                  className="flex h-14 w-16 flex-col items-center justify-center rounded-2xl border border-sky-400/55 bg-sky-500/25 text-white active:scale-95"
                >
                  <ArrowUp className="h-5 w-5 text-sky-300" />
                  <span className="text-[10px] font-extrabold uppercase">Lompat</span>
                </button>
              </div>
            ) : (
              <div className="pointer-events-auto flex items-end gap-2">
                {hud.vehicle === 'plane' && (
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.setVirtualInput({ pitchCmd: 1 })}
                      onPointerUp={() => engineRef.current?.setVirtualInput({ pitchCmd: 0 })}
                      onPointerLeave={() => engineRef.current?.setVirtualInput({ pitchCmd: 0 })}
                      onPointerCancel={() => engineRef.current?.setVirtualInput({ pitchCmd: 0 })}
                      className="flex h-10 w-14 items-center justify-center rounded-xl border border-sky-400/50 bg-sky-500/25 text-[10px] font-black text-sky-200"
                    >
                      NAIK
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.setVirtualInput({ pitchCmd: -1 })}
                      onPointerUp={() => engineRef.current?.setVirtualInput({ pitchCmd: 0 })}
                      onPointerLeave={() => engineRef.current?.setVirtualInput({ pitchCmd: 0 })}
                      onPointerCancel={() => engineRef.current?.setVirtualInput({ pitchCmd: 0 })}
                      className="flex h-10 w-14 items-center justify-center rounded-xl border border-indigo-400/50 bg-indigo-500/25 text-[10px] font-black text-indigo-200"
                    >
                      TURUN
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => engineRef.current?.setVehicle('foot')}
                  className="flex h-11 items-center justify-center rounded-xl border border-slate-400/40 bg-slate-900/85 px-2.5 text-[10px] font-extrabold text-slate-200"
                >
                  Keluar
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.triggerJumpOrHorn()}
                  className="flex h-11 w-12 items-center justify-center rounded-xl border border-sky-400/50 bg-sky-500/25 text-white"
                >
                  {hud.vehicle === 'car' ? <Volume2 className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    audioEngine.unlock();
                    engineRef.current?.setVirtualInput({ throttle: -1 });
                  }}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ throttle: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ throttle: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ throttle: 0 })}
                  className="flex h-12 w-13 items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-500/25 text-[10px] font-black uppercase text-rose-100"
                >
                  Rem
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    audioEngine.unlock();
                    engineRef.current?.setVirtualInput({ throttle: 1 });
                  }}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ throttle: 0 })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ throttle: 0 })}
                  onPointerCancel={() => engineRef.current?.setVirtualInput({ throttle: 0 })}
                  className="flex h-14 w-16 flex-col items-center justify-center rounded-2xl border border-amber-400/60 bg-amber-400/35 text-amber-100 active:scale-95"
                >
                  <Gauge className="h-4 w-4 text-amber-300" />
                  <span className="text-[11px] font-black">GAS</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* MODALS: TOKO BAJU & ARCADE MAHJONG */}
      {shopOpen && (
        <ClothingShopModal
          save={save}
          onUpdateSave={onUpdateSave}
          onEquipSkinLive={(charId, skinId) => engineRef.current?.applyCharacterSkin(charId, skinId)}
          onClose={() => setShopOpen(false)}
        />
      )}

      {arcadeOpen && (
        <ArcadeHallModal
          save={save}
          onUpdateSave={onUpdateSave}
          onArcadePlayed={() => engineRef.current?.notifyArcadePlayed()}
          onClose={() => setArcadeOpen(false)}
        />
      )}
    </div>
  );
}
