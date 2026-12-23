import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Bike,
  Building2,
  Coins,
  Compass,
  Gift,
  LogIn,
  LogOut,
  Maximize2,
  Mountain,
  Play,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Swords,
  TrainFront,
  Trophy,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import lobbyBg from './assets/images/runner_dash_lobby_bg_1797263005182.jpg';
import { AuthGateModal } from './components/AuthGateModal';
import { CharacterShowcaseCanvas } from './components/CharacterShowcaseCanvas';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HangarModal } from './components/HangarModal';
import { LoadingScreen } from './components/LoadingScreen';
import { MotocrossView } from './components/MotocrossView';
import { OpenWorldView } from './components/OpenWorldView';
import { ParkourLevelModal } from './components/ParkourLevelModal';
import { ParkourView } from './components/ParkourView';
import { ProgressionSocialModal } from './components/ProgressionSocialModal';
import { RankBadgeEmblem } from './components/RankBadgeEmblem';
import { RunnerView } from './components/RunnerView';
import { SettingsModal } from './components/SettingsModal';
import { ShopRewardsModal } from './components/ShopRewardsModal';
import { auth, signOutFirebase } from './firebase';
import { audioEngine } from './game/audio';
import { getCharacterDef, getHoverboardDef, getPetDef } from './game/characters';
import { toggleLandscapeFullscreen } from './game/orientation';
import { TOTAL_PARKOUR_LEVELS } from './game/parkourLevels';
import { ACHIEVEMENTS, MAP_BIOMES, getRankTierForRp } from './game/progressionData';
import {
  applyRunToSave,
  loadLocalSave,
  persistLocalSave,
  pullPlayerCloudSave,
  reportTelemetryEvent,
  syncPlayerCloudSave,
  xpNeededForLevel,
} from './game/storage';
import {
  WORLD_EMOTES,
  type ActiveBiomeId,
  type AuthSessionUser,
  type MapBiomeId,
  type MultiplayerRoomSnapshot,
  type NetworkMode,
  type PlayerSaveData,
  type RankTierId,
  type RunMode,
  type RunSummary,
  type WorldPlayerState,
  type WorldVehicleKind,
} from './game/types';

type ActiveModal =
  | null
  | 'hangar'
  | 'shop'
  | 'rewards'
  | 'topup'
  | 'ranked'
  | 'missions'
  | 'leaderboard'
  | 'multiplayer'
  | 'parkour_levels'
  | 'settings';

export function App() {
  const [screen, setScreen] = useState<'loading' | 'auth' | 'menu' | 'play' | 'parkour' | 'motocross' | 'world'>('loading');
  const [save, setSave] = useState<PlayerSaveData>(() => loadLocalSave());
  const [networkMode, setNetworkMode] = useState<NetworkMode>(() => (navigator.onLine ? 'online' : 'offline'));
  const [lobbyDance, setLobbyDance] = useState(false);
  const [lobbyEmoji, setLobbyEmoji] = useState('');
  const lobbyEmojiTimerRef = useRef<number | null>(null);
  const [activeParkourLevel, setActiveParkourLevel] = useState<number>(() =>
    Math.max(1, Math.min(TOTAL_PARKOUR_LEVELS, loadLocalSave().parkourUnlockedLevel || 1))
  );
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  // Token kept strictly in React memory (never persisted in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [achievementToast, setAchievementToast] = useState<string | null>(null);
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [runMode, setRunMode] = useState<RunMode>('casual');
  const [lastRunRpDelta, setLastRunRpDelta] = useState<number | null>(null);
  const [lastPromotedTierId, setLastPromotedTierId] = useState<RankTierId | null>(null);

  // WebSocket Multiplayer state
  const wsRef = useRef<WebSocket | null>(null);
  const [mpConnected, setMpConnected] = useState(false);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomSnapshot | null>(null);
  const [mpPlayerId] = useState(() => `p_${Math.random().toString(36).slice(2, 9)}`);
  const [forcedBiome, setForcedBiome] = useState<ActiveBiomeId | undefined>(undefined);

  // WebSocket Open World GTA 3D state (/ws/world)
  const worldWsRef = useRef<WebSocket | null>(null);
  const [worldConnected, setWorldConnected] = useState(false);
  const [worldPeers, setWorldPeers] = useState<WorldPlayerState[]>([]);

  // Sync audio configuration whenever settings change
  useEffect(() => {
    audioEngine.configure({
      musicVolume: save.settings.musicVolume,
      sfxVolume: save.settings.sfxVolume,
      musicMuted: save.settings.musicMuted,
      sfxMuted: save.settings.sfxMuted,
    });
  }, [save.settings]);

  // Switch music track cleanly by screen
  useEffect(() => {
    if (screen === 'menu') audioEngine.startMusic('menu');
    else if (screen === 'play') audioEngine.startMusic('gameplay');
    else if (screen === 'parkour' || screen === 'motocross' || screen === 'world') audioEngine.startMusic('parkour');
    else audioEngine.stopMusic();
  }, [screen]);

  // Connect / disconnect real-time Open World WebSocket (/ws/world) according to Online/Offline toggle
  useEffect(() => {
    if (screen !== 'world' || networkMode !== 'online' || isOffline) {
      if (worldWsRef.current) {
        try {
          worldWsRef.current.close();
        } catch {
          // ignore
        }
        worldWsRef.current = null;
      }
      setWorldConnected(false);
      setWorldPeers([]);
      return;
    }

    let closedByEffect = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closedByEffect) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/world`);
      worldWsRef.current = ws;

      ws.onopen = () => {
        setWorldConnected(true);
        ws.send(
          JSON.stringify({
            type: 'world:join',
            roomCode: 'KOTA01',
            playerId: mpPlayerId,
            name: save.playerName,
            characterId: save.selectedCharacterId,
            skinId: save.selectedSkinId,
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type?: string;
            players?: WorldPlayerState[];
            playerId?: string;
            emoji?: string;
            ts?: number;
          };
          if (msg.type === 'world:snapshot' && Array.isArray(msg.players)) {
            setWorldPeers(msg.players);
          } else if (msg.type === 'world:emote' && msg.playerId && msg.emoji) {
            setWorldPeers((prev) =>
              prev.map((p) =>
                p.playerId === msg.playerId
                  ? { ...p, emoteEmoji: msg.emoji || '', emoteTs: msg.ts || Date.now() }
                  : p
              )
            );
          }
        } catch {
          // ignore malformed frame
        }
      };

      ws.onclose = () => {
        setWorldConnected(false);
        if (!closedByEffect) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
      ws.onerror = () => {
        ws.close();
      };
    };

    connect();
    return () => {
      closedByEffect = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (worldWsRef.current) {
        try {
          worldWsRef.current.close();
        } catch {
          // ignore
        }
        worldWsRef.current = null;
      }
      setWorldConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, networkMode, isOffline, mpPlayerId]);

  // Online/offline watcher
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Firebase Auth listener for returning Google sessions
  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (fbUser) => {
      if (fbUser) {
        const token = await fbUser.getIdToken();
        setAuthToken(token);
        setAuthUser({
          uid: fbUser.uid,
          username: fbUser.displayName || fbUser.email?.split('@')[0] || 'Sprinter',
          email: fbUser.email || '',
          provider: 'google',
        });
        const merged = await pullPlayerCloudSave(loadLocalSave());
        setSave(merged);
      }
    });
    return () => unsub();
  }, []);

  const updateSave = useCallback(
    (next: PlayerSaveData) => {
      setSave(next);
      persistLocalSave(next);
      if (authUser?.provider === 'google') {
        void syncPlayerCloudSave(next).catch(() => {});
      }
    },
    [authUser]
  );

  // WebSocket Multiplayer Helpers
  const ensureWs = useCallback((): WebSocket => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return wsRef.current;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/multiplayer`);
    ws.onopen = () => setMpConnected(true);
    ws.onclose = () => {
      setMpConnected(false);
      setMpRoom(null);
    };
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data)) as {
          type?: string;
          room?: MultiplayerRoomSnapshot;
        };
        if ((msg.type === 'room:snapshot' || msg.type === 'room:started') && msg.room) {
          setMpRoom(msg.room);
          if (msg.type === 'room:started') {
            setRunMode('multiplayer');
            setLastRunRpDelta(null);
            setLastPromotedTierId(null);
            setForcedBiome(msg.room.mapId);
            setActiveModal(null);
            setScreen('play');
          }
        }
      } catch {
        // Ignore malformed frames
      }
    };
    wsRef.current = ws;
    return ws;
  }, []);

  const joinMpRoom = useCallback(
    (roomCode: string, mode: 'score_duel' | 'coop', mapId: ActiveBiomeId) => {
      const ws = ensureWs();
      const rankTier = getRankTierForRp(save.rankPoints).id;
      const sendJoin = () => {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomCode,
            mode,
            mapId,
            playerId: mpPlayerId,
            name: save.playerName,
            characterId: save.selectedCharacterId,
            rankTier,
            rankPoints: save.rankPoints,
          })
        );
      };
      if (ws.readyState === WebSocket.OPEN) sendJoin();
      else ws.addEventListener('open', sendJoin, { once: true });
    },
    [ensureWs, mpPlayerId, save.playerName, save.rankPoints, save.selectedCharacterId]
  );

  const quickMatchMp = useCallback(
    (mode: 'score_duel' | 'coop', mapId: ActiveBiomeId) => {
      const ws = ensureWs();
      const rankTier = getRankTierForRp(save.rankPoints).id;
      const sendQuick = () => {
        ws.send(
          JSON.stringify({
            type: 'room:quick_match',
            mode,
            mapId,
            playerId: mpPlayerId,
            name: save.playerName,
            characterId: save.selectedCharacterId,
            rankTier,
            rankPoints: save.rankPoints,
          })
        );
      };
      if (ws.readyState === WebSocket.OPEN) sendQuick();
      else ws.addEventListener('open', sendQuick, { once: true });
    },
    [ensureWs, mpPlayerId, save.playerName, save.rankPoints, save.selectedCharacterId]
  );

  const startMpMatch = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:start' }));
    }
  }, []);

  const leaveMpRoom = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
    }
    setMpRoom(null);
  }, []);

  const sendMpState = useCallback(
    (payload: {
      lane: number;
      distance: number;
      score: number;
      coins: number;
      y: number;
      action: string;
      crashed: boolean;
    }) => {
      if (wsRef.current?.readyState === WebSocket.OPEN && mpRoom) {
        wsRef.current.send(JSON.stringify({ type: 'player:state', ...payload }));
      }
    },
    [mpRoom]
  );

  const handleRunComplete = useCallback(
    (summary: RunSummary) => {
      const duelWon =
        runMode === 'multiplayer' && mpRoom?.mode === 'score_duel'
          ? mpRoom.winnerPlayerId === mpPlayerId
          : undefined;
      const { nextSave, newlyUnlockedAchievements, rpDelta, promotedTierId } = applyRunToSave(save, summary, {
        runMode,
        duelWon,
      });
      setLastRunRpDelta(rpDelta);
      setLastPromotedTierId(promotedTierId as RankTierId | null);
      updateSave(nextSave);
      reportTelemetryEvent(
        'run_completed',
        `${runMode} · ${summary.biomeId} · ${summary.distance}m · ${summary.score} pts`
      );
      if (promotedTierId) {
        audioEngine.playAchievement();
        const newTier = getRankTierForRp(nextSave.rankPoints);
        setAchievementToast(`Naik Divisi Ranked: ${newTier.name} (${nextSave.rankPoints.toLocaleString('id-ID')} RP)!`);
        window.setTimeout(() => setAchievementToast(null), 4600);
      } else if (newlyUnlockedAchievements.length > 0) {
        audioEngine.playAchievement();
        const first = ACHIEVEMENTS.find((a) => a.id === newlyUnlockedAchievements[0]);
        if (first) {
          setAchievementToast(`Pencapaian Terbuka: ${first.title} (+${first.rewardCoins} Koin)`);
          window.setTimeout(() => setAchievementToast(null), 4200);
        }
      }
    },
    [mpPlayerId, mpRoom, runMode, save, updateSave]
  );

  const handleParkourLevelCleared = useCallback(
    (res: { level: number; timeSec: number; coinsCollected: number; rewardCoins: number; rewardXp: number }) => {
      const prevBest = save.parkourBestTimes?.[res.level];
      const nextBestTimes = {
        ...(save.parkourBestTimes || {}),
        [res.level]: typeof prevBest === 'number' ? Math.min(prevBest, res.timeSec) : res.timeSec,
      };
      const completedSet = new Set(save.parkourCompletedLevels || []);
      completedSet.add(res.level);
      const nextUnlocked = Math.min(TOTAL_PARKOUR_LEVELS, Math.max(save.parkourUnlockedLevel || 1, res.level + 1));

      let nextXp = save.xp + res.rewardXp;
      let nextLevel = save.level;
      while (nextXp >= xpNeededForLevel(nextLevel)) {
        nextXp -= xpNeededForLevel(nextLevel);
        nextLevel += 1;
      }

      const gainedCoins = res.rewardCoins + res.coinsCollected * 5;
      updateSave({
        ...save,
        coins: save.coins + gainedCoins,
        xp: nextXp,
        level: nextLevel,
        parkourUnlockedLevel: nextUnlocked,
        parkourCompletedLevels: Array.from(completedSet).sort((a, b) => a - b),
        parkourBestTimes: nextBestTimes,
      });
      setAchievementToast(`Parkur Stage ${res.level} Selesai! +${gainedCoins} Koin · +${res.rewardXp} XP`);
      window.setTimeout(() => setAchievementToast(null), 4000);
    },
    [save, updateSave]
  );

  const handleMotocrossSummit = useCallback(
    (res: { timeSec: number; coinsCollected: number; rewardCoins: number; rewardXp: number }) => {
      let nextXp = save.xp + res.rewardXp;
      let nextLevel = save.level;
      while (nextXp >= xpNeededForLevel(nextLevel)) {
        nextXp -= xpNeededForLevel(nextLevel);
        nextLevel += 1;
      }
      const gainedCoins = res.rewardCoins + res.coinsCollected * 5;
      updateSave({
        ...save,
        coins: save.coins + gainedCoins,
        xp: nextXp,
        level: nextLevel,
      });
      setAchievementToast(`Puncak Gunung Motor Cross! +${gainedCoins} Koin · +${res.rewardXp} XP`);
      window.setTimeout(() => setAchievementToast(null), 4200);
    },
    [save, updateSave]
  );

  const handleWorldCoinEarned = useCallback(
    (coinsDelta: number, xpDelta: number) => {
      setSave((prev) => {
        const totalXp = prev.xp + xpDelta;
        let nextLevel = prev.level;
        let remXp = totalXp;
        while (remXp >= xpNeededForLevel(nextLevel)) {
          remXp -= xpNeededForLevel(nextLevel);
          nextLevel += 1;
        }
        const next: PlayerSaveData = {
          ...prev,
          coins: prev.coins + coinsDelta,
          totalCoinsEarned: prev.totalCoinsEarned + coinsDelta,
          xp: remXp,
          level: nextLevel,
        };
        persistLocalSave(next);
        return next;
      });
    },
    []
  );

  const broadcastWorldState = useCallback(
    (state: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      vehicle: WorldVehicleKind;
      action: 'idle' | 'run' | 'jump' | 'dance' | 'drive';
      coins: number;
    }) => {
      const ws = worldWsRef.current;
      if (networkMode === 'online' && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'world:state', ...state }));
      }
    },
    [networkMode]
  );

  const broadcastWorldEmote = useCallback(
    (emoji: string, isDance: boolean) => {
      const ws = worldWsRef.current;
      if (networkMode === 'online' && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'world:emote', emoji, isDance }));
      }
    },
    [networkMode]
  );

  const triggerLobbyEmote = useCallback((emoji: string, isDance: boolean) => {
    audioEngine.unlock();
    audioEngine.playEmoteChime();
    setLobbyEmoji(emoji);
    if (isDance) setLobbyDance(true);
    if (lobbyEmojiTimerRef.current !== null) window.clearTimeout(lobbyEmojiTimerRef.current);
    lobbyEmojiTimerRef.current = window.setTimeout(() => {
      setLobbyEmoji('');
      setLobbyDance(false);
    }, 4200);
  }, []);

  const toggleNetworkMode = useCallback(() => {
    setNetworkMode((prev) => (prev === 'online' ? 'offline' : 'online'));
  }, []);

  const activeChar = getCharacterDef(save.selectedCharacterId);
  const activeBoard = getHoverboardDef(save.selectedHoverboardId);
  const activePet = getPetDef(save.selectedPetId);
  const currentRankTier = getRankTierForRp(save.rankPoints);
  const nextLevelXp = xpNeededForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / nextLevelXp) * 100));

  return (
    <ErrorBoundary>
      <div className="flex h-full w-full items-center justify-center overflow-hidden bg-[#04070E]">
        <div className="game-frame-16x9 text-slate-100">
        {isOffline && (
          <div className="fixed left-1/2 top-2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-400/40 bg-slate-950/95 px-3 py-1.5 text-xs font-semibold text-amber-300 shadow-lg">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Mode Offline Aktif — Progres disimpan lokal</span>
          </div>
        )}

        {achievementToast && (
          <div className="fixed right-4 top-4 z-[70] flex items-center gap-2.5 rounded-2xl border border-emerald-400/50 bg-slate-900 px-4 py-3 text-xs font-bold text-emerald-200 shadow-2xl">
            <Award className="h-5 w-5 text-emerald-400" />
            <span>{achievementToast}</span>
          </div>
        )}

        {screen === 'loading' && (
          <LoadingScreen
            onReady={() => {
              setScreen(authUser ? 'menu' : 'auth');
            }}
          />
        )}

        {screen === 'auth' && (
          <AuthGateModal
            onAuthenticated={async (user, token) => {
              setAuthUser(user);
              setAuthToken(token);
              let nextSave = { ...save, playerName: user.username.slice(0, 24) };
              if (user.provider === 'google') {
                nextSave = await pullPlayerCloudSave(nextSave);
                void syncPlayerCloudSave(nextSave).catch(() => {});
              }
              updateSave(nextSave);
              setScreen('menu');
            }}
            onPlayGuest={() => {
              setAuthUser({ uid: 'guest', username: save.playerName, email: '', provider: 'guest' });
              setAuthToken(null);
              setScreen('menu');
            }}
          />
        )}

        {screen === 'play' && (
          <RunnerView
            save={save}
            runMode={runMode}
            forcedBiome={forcedBiome}
            multiplayerRoom={mpRoom}
            localPlayerId={mpPlayerId}
            lastRpDelta={lastRunRpDelta}
            promotedTierId={lastPromotedTierId}
            onSendMpState={sendMpState}
            onSaveScreenshot={(url) => setScreenshots((prev) => [url, ...prev].slice(0, 6))}
            onRunComplete={handleRunComplete}
            onExitToMenu={() => {
              setForcedBiome(undefined);
              setLastRunRpDelta(null);
              setLastPromotedTierId(null);
              setScreen('menu');
            }}
          />
        )}

        {screen === 'parkour' && (
          <ParkourView
            save={save}
            level={activeParkourLevel}
            onSelectLevel={(nextLv) => {
              setActiveParkourLevel(Math.max(1, Math.min(TOTAL_PARKOUR_LEVELS, nextLv)));
            }}
            onOpenLevelSelect={() => setActiveModal('parkour_levels')}
            onLevelCleared={handleParkourLevelCleared}
            onExitToMenu={() => setScreen('menu')}
          />
        )}

        {screen === 'motocross' && (
          <MotocrossView
            save={save}
            onSummitReached={handleMotocrossSummit}
            onExitToMenu={() => setScreen('menu')}
          />
        )}

        {screen === 'world' && (
          <OpenWorldView
            save={save}
            networkMode={networkMode}
            localPlayerId={mpPlayerId}
            worldPeers={worldPeers}
            worldConnected={worldConnected}
            onUpdateSave={updateSave}
            onToggleNetworkMode={toggleNetworkMode}
            onCoinEarned={handleWorldCoinEarned}
            onBroadcastState={broadcastWorldState}
            onBroadcastEmote={broadcastWorldEmote}
            onExitToMenu={() => setScreen('menu')}
          />
        )}

        {screen === 'menu' && (
          <div className="relative flex h-full w-full flex-col overflow-y-auto bg-[#080C16]">
            <img
              src={lobbyBg}
              alt="Runner Dash Hangar"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080C16]/85 via-[#080C16]/70 to-[#080C16]" />

            {/* Top Bar */}
            <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playButtonClick();
                    setActiveModal('ranked');
                  }}
                  title="Lihat Divisi Ranked & Emblem"
                  className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-950/75 px-2.5 py-1.5 transition hover:border-amber-400/50"
                >
                  <RankBadgeEmblem tierId={currentRankTier.id} size={40} />
                  <div className="hidden text-left sm:block">
                    <div className="font-display text-xs font-black" style={{ color: currentRankTier.accentHex }}>
                      {currentRankTier.name}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-slate-300">
                      {save.rankPoints.toLocaleString('id-ID')} RP
                    </div>
                  </div>
                </button>
                <div>
                  <h1 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    RUNNER DASH <span className="text-amber-400">3D</span>
                  </h1>
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <span className="font-bold text-sky-400">{save.playerName}</span>
                    <span>·</span>
                    <span className="font-mono-num">Lv.{save.level} ({xpPct}%)</span>
                    {save.vipLevel > 0 && (
                      <>
                        <span>·</span>
                        <span className="font-bold text-amber-400">VIP {save.vipLevel}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playButtonClick();
                    toggleNetworkMode();
                  }}
                  title="Ganti Mode Offline / Online untuk semua mode"
                  className={`flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                    networkMode === 'online'
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-600 bg-slate-900 text-slate-300'
                  }`}
                >
                  {networkMode === 'online' ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                  <span>{networkMode === 'online' ? 'Online' : 'Offline'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('topup')}
                  className="flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl border border-amber-400/35 bg-amber-400/15 px-3.5 py-2 font-mono-num text-sm font-extrabold text-amber-300 hover:bg-amber-400/25"
                >
                  <Coins className="h-4 w-4" />
                  <span>{save.coins.toLocaleString('id-ID')}</span>
                </button>

                {authUser?.provider === 'guest' || !authUser ? (
                  <button
                    type="button"
                    onClick={() => setScreen('auth')}
                    className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-400/40 bg-sky-400/15 px-3.5 py-2 text-xs font-bold text-sky-300 hover:bg-sky-400/25"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Login / Daftar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      if (authUser.provider === 'google') await signOutFirebase();
                      setAuthUser(null);
                      setAuthToken(null);
                      setScreen('auth');
                    }}
                    className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
                  >
                    <UserCheck className="h-4 w-4 text-emerald-400" />
                    <span className="hidden sm:inline">{authUser.provider === 'google' ? 'Google' : 'Akun'}</span>
                    <LogOut className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playButtonClick();
                    void toggleLandscapeFullscreen();
                  }}
                  title="Layar Penuh Miring (Landscape)"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playButtonClick();
                    setActiveModal('settings');
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Main Lobby Stage */}
            <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-3 px-3 py-2.5 sm:grid-cols-12 sm:gap-4 sm:px-5 sm:py-3 lg:gap-6 lg:px-6 lg:py-5">
              {/* Left 3D Character Pedestal */}
              <section className="relative flex flex-col rounded-3xl border border-white/10 bg-slate-950/70 p-2.5 sm:col-span-5 sm:p-3 lg:p-4">
                {lobbyEmoji && (
                  <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 animate-bounce rounded-full border-2 border-amber-400 bg-white px-3 py-1 text-3xl shadow-2xl">
                    {lobbyEmoji}
                  </div>
                )}
                <CharacterShowcaseCanvas
                  characterId={save.selectedCharacterId}
                  skinId={save.selectedSkinId}
                  hoverboardId={save.selectedHoverboardId}
                  petId={save.selectedPetId}
                  clip={lobbyDance ? 'Dance' : 'Idle'}
                  className="h-40 w-full sm:h-44 md:h-56 lg:h-72"
                />
                {/* Funny Dancing Emoji Strip */}
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
                  {WORLD_EMOTES.slice(0, 6).map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      title={em.label}
                      onClick={() => triggerLobbyEmote(em.emoji, Boolean(em.isDance))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-900/90 text-base transition hover:scale-110 hover:border-amber-400 active:scale-95"
                    >
                      {em.emoji}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2 lg:mt-3 lg:pt-3">
                  <div>
                    <div className="font-display text-sm font-extrabold text-white lg:text-base">
                      {activeChar.name} · Lv.{save.characterLevels[save.selectedCharacterId] || 1}
                    </div>
                    <div className="text-[11px] text-slate-400 lg:text-xs">
                      Board: {activeBoard.name} {activePet ? `· Pet: ${activePet.name}` : '· Belum ada Pet'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playButtonClick();
                      setActiveModal('hangar');
                    }}
                    className="min-h-[34px] whitespace-nowrap rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-slate-700 lg:min-h-[38px] lg:px-3.5 lg:py-2"
                  >
                    Ubah di Hangar
                  </button>
                </div>
              </section>

              {/* Right Map Selector & Action Center */}
              <section className="flex flex-col gap-2.5 sm:col-span-7 lg:gap-4">
                {/* Best Stats Summary */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-3.5">
                    <div className="text-[11px] text-slate-400">Skor Terbaik</div>
                    <div className="mt-0.5 font-mono-num text-lg font-extrabold text-white">
                      {save.bestScore.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-3.5">
                    <div className="text-[11px] text-slate-400">Jarak Terbaik</div>
                    <div className="mt-0.5 font-mono-num text-lg font-extrabold text-sky-400">
                      {save.bestDistance} m
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-3.5">
                    <div className="text-[11px] text-slate-400">Total Sesi</div>
                    <div className="mt-0.5 font-mono-num text-lg font-extrabold text-amber-300">
                      {save.totalRuns}
                    </div>
                  </div>
                </div>

                {/* 6 Biomes + Random Map Selector */}
                <div className="rounded-3xl border border-white/10 bg-slate-950/75 p-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-2 font-display text-sm font-bold text-white">
                      <Compass className="h-4 w-4 text-sky-400" />
                      Pilih Arena / Bioma (6 Map + Acak)
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSave({ ...save, selectedMapId: 'random' })}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                        save.selectedMapId === 'random'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      Acak (Random)
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {MAP_BIOMES.map((m) => {
                      const active = save.selectedMapId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            audioEngine.playButtonClick();
                            updateSave({ ...save, selectedMapId: m.id as MapBiomeId });
                          }}
                          className={`rounded-2xl border p-3 text-left transition ${
                            active
                              ? 'border-sky-400 bg-sky-500/15'
                              : 'border-slate-800 bg-slate-900/75 hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-extrabold text-white">{m.name}</div>
                          <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{m.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mode Lari Selector + Kota Besar GTA 3D + Parkur 50 + Motor Cross */}
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playButtonClick();
                      setRunMode('casual');
                    }}
                    className={`flex min-h-[42px] items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-[11px] font-extrabold transition ${
                      runMode === 'casual'
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-slate-800 bg-slate-950/75 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span className="whitespace-nowrap">Santai</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playButtonClick();
                      setRunMode('subway');
                    }}
                    className={`flex min-h-[42px] items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-[11px] font-extrabold transition ${
                      runMode === 'subway'
                        ? 'border-yellow-400 bg-yellow-500/20 text-yellow-200'
                        : 'border-slate-800 bg-slate-950/75 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <TrainFront className="h-3.5 w-3.5 text-yellow-400" />
                    <span className="whitespace-nowrap">Subway</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playButtonClick();
                      setRunMode('ranked');
                    }}
                    className={`flex min-h-[42px] items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-[11px] font-extrabold transition ${
                      runMode === 'ranked'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-slate-950/75 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <RankBadgeEmblem tierId={currentRankTier.id} size={18} />
                    <span className="whitespace-nowrap">Ranked</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playButtonClick();
                      setActiveModal('parkour_levels');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-2xl border border-emerald-400/45 bg-emerald-500/15 px-1.5 py-2 text-[11px] font-extrabold text-emerald-200 transition hover:bg-emerald-500/25"
                  >
                    <Mountain className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="whitespace-nowrap">Parkur 50</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playButtonClick();
                      setScreen('motocross');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-2xl border border-orange-400/50 bg-orange-500/20 px-1.5 py-2 text-[11px] font-extrabold text-orange-200 transition hover:bg-orange-500/30"
                  >
                    <Bike className="h-3.5 w-3.5 text-orange-400" />
                    <span className="whitespace-nowrap">Cross</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      audioEngine.playButtonClick();
                      setScreen('world');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-2xl border border-fuchsia-400/55 bg-fuchsia-500/20 px-1.5 py-2 text-[11px] font-extrabold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
                  >
                    <Building2 className="h-3.5 w-3.5 text-fuchsia-300" />
                    <span className="whitespace-nowrap">Kota 3D</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playButtonClick();
                    if (runMode === 'multiplayer') setRunMode('casual');
                    setLastRunRpDelta(null);
                    setLastPromotedTierId(null);
                    setForcedBiome(undefined);
                    setScreen('play');
                  }}
                  className={`flex min-h-[56px] w-full items-center justify-center gap-3 whitespace-nowrap rounded-2xl px-6 py-3.5 font-display text-lg font-black tracking-wide text-slate-950 shadow-xl transition hover:brightness-105 active:scale-[0.99] ${
                    runMode === 'ranked'
                      ? 'bg-gradient-to-r from-amber-400 via-orange-300 to-rose-400'
                      : runMode === 'subway'
                        ? 'bg-gradient-to-r from-yellow-400 via-amber-300 to-orange-400'
                        : 'bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-400'
                  }`}
                >
                  <Play className="h-6 w-6 fill-slate-950" />
                  <span>
                    {runMode === 'ranked'
                      ? 'MULAI MODE RANKED'
                      : runMode === 'subway'
                        ? 'MULAI SUBWAY SURF'
                        : 'MULAI LARI SEKARANG'}
                  </span>
                </button>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {[
                    { id: 'ranked', label: 'Ranked', icon: ShieldCheck, color: 'text-amber-400' },
                    { id: 'multiplayer', label: 'Adu Score', icon: Swords, color: 'text-rose-400' },
                    { id: 'hangar', label: 'Hangar & Pet', icon: Sparkles, color: 'text-sky-400' },
                    { id: 'shop', label: 'Toko & DANA', icon: ShoppingBag, color: 'text-amber-300' },
                    { id: 'rewards', label: 'Hadiah & Spin', icon: Gift, color: 'text-emerald-400' },
                    { id: 'missions', label: 'Misi & Pass', icon: Trophy, color: 'text-indigo-400' },
                  ].map((nav) => {
                    const Icon = nav.icon;
                    return (
                      <button
                        key={nav.id}
                        type="button"
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playButtonClick();
                          setActiveModal(nav.id as ActiveModal);
                        }}
                        className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl border border-white/10 bg-slate-950/75 px-2 py-2.5 text-xs font-bold text-slate-200 transition hover:border-white/25 hover:bg-slate-900"
                      >
                        <Icon className={`h-4 w-4 ${nav.color}`} />
                        <span className="whitespace-nowrap">{nav.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </main>
          </div>
        )}

        {/* Modals */}
        {activeModal === 'hangar' && (
          <HangarModal save={save} onUpdateSave={updateSave} onClose={() => setActiveModal(null)} />
        )}

        {(activeModal === 'shop' || activeModal === 'rewards' || activeModal === 'topup') && (
          <ShopRewardsModal
            save={save}
            authUser={authUser}
            authToken={authToken}
            initialTab={activeModal}
            onUpdateSave={updateSave}
            onRequestAuth={() => {
              setActiveModal(null);
              setScreen('auth');
            }}
            onClose={() => setActiveModal(null)}
          />
        )}

        {(activeModal === 'ranked' ||
          activeModal === 'missions' ||
          activeModal === 'leaderboard' ||
          activeModal === 'multiplayer') && (
          <ProgressionSocialModal
            save={save}
            initialTab={activeModal}
            mpRoom={mpRoom}
            mpConnected={mpConnected}
            onUpdateSave={updateSave}
            onStartRankedRun={() => {
              audioEngine.unlock();
              audioEngine.playButtonClick();
              setRunMode('ranked');
              setLastRunRpDelta(null);
              setLastPromotedTierId(null);
              setForcedBiome(undefined);
              setActiveModal(null);
              setScreen('play');
            }}
            onJoinRoom={joinMpRoom}
            onQuickMatch={quickMatchMp}
            onStartMpMatch={startMpMatch}
            onLeaveRoom={leaveMpRoom}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'parkour_levels' && (
          <ParkourLevelModal
            save={save}
            onSelectLevel={(lv) => {
              audioEngine.unlock();
              setActiveParkourLevel(lv);
              setActiveModal(null);
              setScreen('parkour');
            }}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'settings' && (
          <SettingsModal
            settings={save.settings}
            screenshots={screenshots}
            onChangeSettings={(nextSettings) => updateSave({ ...save, settings: nextSettings })}
            onClose={() => setActiveModal(null)}
          />
        )}
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default App;
