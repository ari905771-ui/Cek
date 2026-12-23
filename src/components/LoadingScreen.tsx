import { useEffect, useState } from 'react';
import splashHero from '../assets/images/runner_dash_splash_1797263005175.jpg';

interface LoadingScreenProps {
  onReady: () => void;
}

export function LoadingScreen({ onReady }: LoadingScreenProps) {
  const [phase, setPhase] = useState<'splash' | 'loading'>('splash');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const splashTimer = window.setTimeout(() => {
      setPhase('loading');
    }, 650);

    const interval = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) return 100;
        return Math.min(100, prev + Math.floor(14 + Math.random() * 18));
      });
    }, 110);

    return () => {
      window.clearTimeout(splashTimer);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (progress >= 100) {
      const doneTimer = window.setTimeout(onReady, 220);
      return () => window.clearTimeout(doneTimer);
    }
    return undefined;
  }, [progress, onReady]);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#080C16] p-4 text-white">
      <img
        src={splashHero}
        alt="Runner Dash 3D Ultimate"
        className="absolute inset-0 h-full w-full object-cover opacity-75"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#080C16] via-[#080C16]/60 to-[#080C16]/35" />

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center text-center">
        <div className="font-hud text-[10px] font-semibold uppercase tracking-[0.26em] text-sky-400 sm:text-xs">
          {phase === 'splash' ? 'Studio Arcade Edition' : 'Menyiapkan Arena 3D & Kota Besar'}
        </div>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:mt-2 sm:text-4xl">
          RUNNER DASH <span className="text-amber-400">3D</span>
        </h1>
        <p className="mt-1 text-[11px] text-slate-300 sm:text-xs">
          Kota Besar GTA 3D · Motor Cross Gunung · Parkur 50 · Subway · Offline & Online
        </p>

        <div className="mt-4 w-full sm:mt-6">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-300 sm:text-xs">
            <span>{progress < 45 ? 'Memuat Mesin 3D & PBR' : progress < 85 ? 'Menghubungkan Save & Audio' : 'Siap Meluncur'}</span>
            <span className="font-mono-num font-bold text-sky-400">{progress}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/90 ring-1 ring-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-400 transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
