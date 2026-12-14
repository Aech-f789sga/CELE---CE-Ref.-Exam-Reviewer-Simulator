import React, { memo, useEffect, useRef, useState } from 'react';
import {
  getMinecraftModWallpaperUrls,
  type MinecraftModVariant,
} from '../data/minecraftMod';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type MinecraftWallpaperMode = 'live' | 'still' | 'voxel';

export const MINECRAFT_WALLPAPER_EVENT = 'ce-mc-wallpaper-mode';

export function getMinecraftWallpaperMode(): MinecraftWallpaperMode {
  try {
    const v = localStorage.getItem('ce_minecraft_wallpaper');
    if (v === 'still' || v === 'voxel') return v;
  } catch {
    // ignore
  }
  return 'live';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  kind: 'primary' | 'ember' | 'dust';
  phase: number;
}

/** Lightweight square pixel XP orbs & warm hearth embers drifting across the backdrop. */
const VoxelParticlesCanvas: React.FC<{ variant: MinecraftModVariant }> = ({ variant }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = window.innerWidth;
    let h = window.innerHeight;
    let particles: Particle[] = [];

    const isFireplace = variant === 'minecraft_fireplace';
    const spawn = (): Particle => {
      const roll = Math.random();
      const kind: Particle['kind'] = roll < 0.45 ? 'primary' : roll < 0.78 ? 'ember' : 'dust';
      return {
        x: isFireplace ? Math.random() * Math.min(w * 0.75, 900) : Math.random() * w,
        y: isFireplace ? h * (0.45 + Math.random() * 0.55) : Math.random() * h,
        vx: isFireplace ? (Math.random() - 0.35) * 0.32 : (Math.random() - 0.5) * 0.28,
        vy: isFireplace ? -(0.32 + Math.random() * 0.52) : -(0.2 + Math.random() * 0.38),
        size: kind === 'dust' ? 3 : 4 + Math.floor(Math.random() * 3),
        alpha: 0.28 + Math.random() * 0.48,
        kind,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = w < 640 ? 22 : 44;
      particles = Array.from({ length: count }, spawn);
    };

    resize();
    window.addEventListener('resize', resize);

    let last = 0;
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      if (document.hidden || t - last < 45) return;
      last = t;

      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx + Math.sin(t * 0.001 + p.phase) * 0.16;
        p.y += p.vy;

        if (p.y < -12) {
          p.y = h + 10;
          p.x = isFireplace ? Math.random() * Math.min(w * 0.75, 900) : Math.random() * w;
        }
        if (p.x < -12) p.x = w + 10;
        if (p.x > w + 12) p.x = -10;

        const flicker = 0.72 + 0.28 * Math.sin(t * 0.005 + p.phase);
        ctx.globalAlpha = p.alpha * flicker;
        if (isFireplace) {
          if (p.kind === 'primary') ctx.fillStyle = '#ff8c2a';
          else if (p.kind === 'ember') ctx.fillStyle = '#fbbf24';
          else ctx.fillStyle = '#fde68a';
        } else {
          if (p.kind === 'primary') ctx.fillStyle = '#7dff3a';
          else if (p.kind === 'ember') ctx.fillStyle = '#ffaa33';
          else ctx.fillStyle = '#4ec445';
        }
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      ctx.globalAlpha = 1;
    };

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [variant]);

  return <canvas ref={canvasRef} className="mc-particles" aria-hidden="true" />;
};

/** Compact animated stone hearth & sleeping fox diorama showcased in the hero banner. */
export const MinecraftFireplaceHero: React.FC<{ className?: string }> = memo(({ className = '' }) => {
  const reduced = prefersReducedMotion();
  return (
    <div className={`pointer-events-none select-none ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 460 190"
        className="w-full h-full"
        preserveAspectRatio="xMaxYMax meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        shapeRendering="crispEdges"
      >
        <defs>
          <radialGradient id="heroHearthGlow" cx="295" cy="148" r="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff8c2a" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#1a120d" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx="295" cy="145" rx="165" ry="95" fill="url(#heroHearthGlow)" />

        {/* Small frosty taiga window to the left of the hearth */}
        <g transform="translate(32 28)">
          <rect x="0" y="0" width="96" height="80" fill="#3a2315" />
          <rect x="6" y="6" width="84" height="68" fill="#091322" />
          <rect x="64" y="14" width="12" height="12" fill="#e2e8f0" opacity="0.88" />
          <rect x="16" y="18" width="4" height="4" fill="#fef3c7" opacity="0.75" />
          <rect x="38" y="26" width="3" height="3" fill="#e0f2fe" opacity="0.7" />
          <path d="M12 74 V52 H20 V42 H26 V32 H32 V42 H38 V52 H46 V74 Z" fill="#10251c" />
          <rect x="6" y="66" width="84" height="8" fill="#cbd5e1" opacity="0.85" />
          <rect x="45" y="6" width="6" height="68" fill="#4e301c" />
          <rect x="6" y="38" width="84" height="6" fill="#4e301c" />
        </g>

        {/* Oak floor plank strip */}
        <rect x="0" y="166" width="460" height="24" fill="#2c190f" />
        <rect x="0" y="166" width="460" height="4" fill="#462a19" />

        {/* Stone brick Minecraft fireplace & mantle */}
        <g transform="translate(174 12)">
          <rect x="26" y="0" width="194" height="28" fill="#322c29" />
          <rect x="34" y="4" width="84" height="20" fill="#3d3632" />
          <rect x="126" y="4" width="86" height="20" fill="#36302d" />

          {/* Timber mantle */}
          <rect x="8" y="26" width="230" height="16" fill="#4e301c" />
          <rect x="8" y="26" width="230" height="4" fill="#6b4328" />
          {/* Flower pot & warm candle */}
          <rect x="28" y="10" width="14" height="16" fill="#8c4b32" />
          <rect x="32" y="-2" width="6" height="12" fill="#3a7d44" />
          <rect x="200" y="12" width="10" height="14" fill="#f3e8d2" />
          <rect x="203" y="4" width="4" height="6" fill="#fbbf24" />

          {/* Stone surround */}
          <rect x="14" y="42" width="218" height="114" fill="#35302d" />
          <rect x="22" y="48" width="46" height="22" fill="#443d39" />
          <rect x="74" y="48" width="98" height="22" fill="#3c3633" />
          <rect x="178" y="48" width="46" height="22" fill="#443d39" />
          <rect x="14" y="74" width="32" height="36" fill="#403a36" />
          <rect x="200" y="74" width="32" height="36" fill="#403a36" />
          <rect x="14" y="114" width="32" height="40" fill="#38322f" />
          <rect x="200" y="114" width="32" height="40" fill="#38322f" />

          {/* Hearth base */}
          <rect x="0" y="152" width="246" height="14" fill="#47413d" />
          <rect x="0" y="152" width="246" height="4" fill="#5b534e" />

          {/* Firebox interior */}
          <rect x="46" y="72" width="154" height="80" fill="#140905" />
          <rect x="52" y="78" width="142" height="68" fill="#1e0c06" />

          {/* Campfire oak logs & glowing ember coals */}
          <rect x="64" y="130" width="118" height="14" fill="#4c2c18" />
          <rect x="72" y="120" width="102" height="12" fill="#5e361d" />
          <rect x="82" y="134" width="18" height="6" fill="#ff5722" />
          <rect x="142" y="132" width="20" height="6" fill="#ff7828" />
          <rect x="114" y="124" width="18" height="6" fill="#ffa726" />

          {/* Crackling campfire flames */}
          <g className={reduced ? '' : 'mc-flame-flicker'}>
            <path
              d="M78 124 V104 H88 V88 H100 V104 H112 V76 H126 V94 H136 V82 H148 V106 H160 V124 Z"
              fill="#ff6d00"
            />
            <path
              d="M88 124 V106 H100 V94 H114 V84 H126 V102 H140 V96 H148 V124 Z"
              fill="#ffa726"
            />
            <path
              d="M100 124 V108 H114 V98 H126 V110 H138 V124 Z"
              fill="#ffe082"
            />
          </g>

          {/* Curled-up sleeping orange Minecraft fox nestled inside the warm fireplace hearth */}
          <g transform="translate(56 96)" className={reduced ? '' : 'mc-fox-breathe'}>
            <rect x="10" y="58" width="114" height="8" fill="#1e0a04" opacity="0.72" />
            {/* Orange fur torso */}
            <rect x="20" y="24" width="74" height="34" fill="#e86f24" />
            <rect x="28" y="18" width="58" height="14" fill="#f38a38" />
            <rect x="38" y="22" width="38" height="6" fill="#fb9e4f" />
            {/* Dark paws */}
            <rect x="18" y="50" width="14" height="10" fill="#2b1710" />
            <rect x="42" y="52" width="14" height="8" fill="#2b1710" />
            {/* Fox head resting on paws */}
            <rect x="72" y="20" width="38" height="32" fill="#e86f24" />
            <rect x="76" y="16" width="30" height="8" fill="#f38a38" />
            {/* Ears with dark tips */}
            <rect x="74" y="8" width="8" height="10" fill="#2b1710" />
            <rect x="76" y="12" width="4" height="6" fill="#e86f24" />
            <rect x="100" y="8" width="8" height="10" fill="#2b1710" />
            <rect x="102" y="12" width="4" height="6" fill="#e86f24" />
            {/* White cheek tufts & snout */}
            <rect x="80" y="38" width="32" height="14" fill="#f7efe2" />
            <rect x="106" y="40" width="10" height="10" fill="#e86f24" />
            <rect x="114" y="44" width="6" height="6" fill="#21120c" />
            {/* Peaceful closed sleeping eyes */}
            <rect x="82" y="32" width="8" height="4" fill="#21120c" />
            <rect x="98" y="32" width="8" height="4" fill="#21120c" />
            {/* Fluffy curled orange & cream-tipped tail */}
            <rect x="6" y="32" width="20" height="24" fill="#e86f24" />
            <rect x="10" y="42" width="32" height="16" fill="#f38a38" />
            <rect x="42" y="46" width="22" height="14" fill="#f7efe2" />
            <rect x="56" y="48" width="10" height="10" fill="#fffaf0" />
          </g>

          {/* Rising sleepy pixel Zzz glyphs above the sleeping fox */}
          {!reduced && (
            <g className="mc-sleep-zzz" fill="#fde68a">
              <path d="M168 90 H178 V93 H171 V96 H178 V99 H168 V96 H175 V93 H168 Z" opacity="0.9" />
              <path d="M182 74 H194 V77 H185 V81 H194 V84 H182 V81 H191 V77 H182 Z" opacity="0.74" />
            </g>
          )}
        </g>

        {/* Hanging Minecraft lantern on right corner */}
        <g transform="translate(422 0)">
          <rect x="10" y="0" width="3" height="44" fill="#1f2937" />
          <rect x="6" y="44" width="11" height="4" fill="#374151" />
          <rect x="3" y="48" width="17" height="20" fill="#1e293b" />
          <rect x="6" y="52" width="11" height="12" fill="#f59e0b" />
          <rect x="8" y="54" width="7" height="8" fill="#fde68a" />
          <rect x="2" y="68" width="19" height="4" fill="#374151" />
        </g>
      </svg>
    </div>
  );
});

MinecraftFireplaceHero.displayName = 'MinecraftFireplaceHero';

export const MinecraftBackdrop: React.FC<{
  variant?: MinecraftModVariant;
  className?: string;
}> = memo(({ variant = 'minecraft', className = '' }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reduced = prefersReducedMotion();
  const [mode, setMode] = useState<MinecraftWallpaperMode>(() => getMinecraftWallpaperMode());
  const modMedia = getMinecraftModWallpaperUrls(variant);
  const isFireplace = variant === 'minecraft_fireplace';

  useEffect(() => {
    const onModeChange = () => {
      setMode(getMinecraftWallpaperMode());
    };
    window.addEventListener(MINECRAFT_WALLPAPER_EVENT, onModeChange);
    return () => {
      window.removeEventListener(MINECRAFT_WALLPAPER_EVENT, onModeChange);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onVisibility = () => {
      if (document.hidden) video.pause();
      else if (!prefersReducedMotion()) video.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const showLiveVideo = mode === 'live' && Boolean(modMedia.videoUrl || modMedia.mobileVideoUrl);
  const showStillImage = !showLiveVideo && mode !== 'voxel' && Boolean(modMedia.stillUrl);
  const animateSky = !reduced && mode !== 'still';

  return (
    <div
      className={`mc-backdrop ${isFireplace ? 'mc-backdrop--fireplace' : ''} ${className}`}
      aria-hidden="true"
    >
      <div className={`mc-sky-base ${isFireplace ? 'mc-sky-base--fireplace' : ''}`} />

      {!isFireplace && (
        <svg
          className="mc-horizon-svg"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          shapeRendering="crispEdges"
        >
          {/* Distant blocky stars & pixel moon */}
          <rect x="1160" y="92" width="44" height="44" fill="#d8ecd4" opacity="0.16" />
          <rect x="1168" y="100" width="28" height="28" fill="#eef9eb" opacity="0.22" />
          {[
            [140, 110], [280, 74], [420, 146], [610, 88], [790, 130], [950, 78], [1340, 152],
          ].map(([x, y], i) => (
            <rect key={`star-${i}`} x={x} y={y} width="4" height="4" fill="#c7f5bd" opacity="0.28" />
          ))}

          {/* Far blocky mountain ridge */}
          <path
            d="M0 900 V680 H120 V632 H220 V584 H360 V648 H500 V608 H660 V664 H820 V592 H980 V640 H1120 V568 H1280 V624 H1440 V900 Z"
            fill="#142517"
            opacity="0.94"
          />
          {/* Mid blocky forest ridge */}
          <path
            d="M0 900 V740 H80 V708 H160 V756 H280 V716 H400 V768 H560 V724 H700 V772 H860 V720 H1020 V764 H1180 V708 H1320 V748 H1440 V900 Z"
            fill="#1b331f"
            opacity="0.96"
          />
          {/* Crisp 4px voxel grass rim along foreground ridge */}
          <path
            d="M0 740 H80 V708 H160 V756 H280 V716 H400 V768 H560 V724 H700 V772 H860 V720 H1020 V764 H1180 V708 H1320 V748 H1440 V754 H1320 V714 H1180 V770 H1020 V726 H860 V778 H700 V730 H560 V774 H400 V722 H280 V762 H160 V714 H80 V746 H0 Z"
            fill="#2f6137"
            opacity="0.65"
          />
          {/* Subtle glowing lantern / window blocks in the treeline */}
          <rect x="332" y="742" width="8" height="8" fill="#f5b942" opacity="0.6" />
          <rect x="344" y="742" width="8" height="8" fill="#f5b942" opacity="0.4" />
          <rect x="1084" y="736" width="8" height="8" fill="#7dff3a" opacity="0.5" />
          <rect x="1220" y="728" width="8" height="8" fill="#f5b942" opacity="0.55" />
        </svg>
      )}

      {/* Repo-bundled Minecraft / Fireplace GX mod wallpaper */}
      {showLiveVideo && (
        <video
          ref={videoRef}
          className="mc-mod-media"
          poster={modMedia.stillUrl}
          autoPlay={!reduced}
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
        >
          {modMedia.mobileVideoUrl && (
            <source src={modMedia.mobileVideoUrl} media="(max-width: 820px)" />
          )}
          {modMedia.videoUrl && <source src={modMedia.videoUrl} />}
        </video>
      )}
      {showStillImage && modMedia.stillUrl && (
        <img
          src={modMedia.stillUrl}
          alt=""
          className={`mc-mod-media ${animateSky ? 'mc-mod-live-glow' : ''}`}
          referrerPolicy="no-referrer"
        />
      )}

      {/* Animated Fireplace hearth flicker + sleeping fox breathing & Zzz */}
      {isFireplace && (
        <svg
          className="mc-horizon-svg"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          shapeRendering="crispEdges"
        >
          {mode === 'voxel' && (
            <>
              <rect x="0" y="756" width="1440" height="144" fill="#22130b" opacity="0.92" />
              <rect x="44" y="420" width="260" height="364" fill="#2c2623" opacity="0.92" />
              <rect x="88" y="620" width="172" height="136" fill="#120804" />
              <rect x="108" y="720" width="132" height="20" fill="#4c2c18" />
            </>
          )}

          {/* Flickering hearth warm light */}
          <ellipse
            cx="176"
            cy="705"
            rx="240"
            ry="150"
            fill="#f97316"
            className={animateSky ? 'mc-hearth-glow' : ''}
            opacity="0.18"
          />

          {/* Live animated campfire flame tongues inside fireplace */}
          <g className={animateSky ? 'mc-flame-flicker' : ''}>
            <path
              d="M120 712 V686 H132 V664 H146 V686 H160 V648 H176 V672 H188 V656 H202 V688 H216 V712 Z"
              fill="#ff6d00"
              opacity="0.9"
            />
            <path
              d="M132 712 V688 H146 V672 H162 V660 H176 V682 H192 V674 H202 V712 Z"
              fill="#ffa726"
              opacity="0.92"
            />
            <path
              d="M146 712 V692 H162 V680 H176 V694 H190 V712 Z"
              fill="#ffe082"
              opacity="0.95"
            />
          </g>

          {/* Sleeping orange fox nestled inside the fireplace hearth */}
          <g
            transform="translate(102 686)"
            className={animateSky ? 'mc-fox-breathe' : ''}
          >
            <rect x="24" y="28" width="84" height="40" fill="#e86f24" />
            <rect x="32" y="20" width="68" height="16" fill="#f38a38" />
            <rect x="82" y="24" width="44" height="36" fill="#e86f24" />
            <rect x="84" y="12" width="10" height="12" fill="#2b1710" />
            <rect x="86" y="16" width="6" height="8" fill="#e86f24" />
            <rect x="114" y="12" width="10" height="12" fill="#2b1710" />
            <rect x="116" y="16" width="6" height="8" fill="#e86f24" />
            <rect x="92" y="44" width="36" height="16" fill="#f7efe2" />
            <rect x="122" y="46" width="12" height="12" fill="#e86f24" />
            <rect x="130" y="50" width="8" height="8" fill="#21120c" />
            <rect x="94" y="38" width="10" height="4" fill="#21120c" />
            <rect x="112" y="38" width="10" height="4" fill="#21120c" />
            <rect x="8" y="36" width="24" height="28" fill="#e86f24" />
            <rect x="12" y="48" width="36" height="20" fill="#f38a38" />
            <rect x="48" y="52" width="26" height="18" fill="#f7efe2" />
            <rect x="64" y="56" width="12" height="12" fill="#fffaf0" />
          </g>

          {/* Rising sleepy pixel Zzz glyphs */}
          {animateSky && (
            <g className="mc-sleep-zzz" fill="#fde68a">
              <path d="M224 676 H236 V680 H228 V684 H236 V688 H224 V684 H232 V680 H224 Z" opacity="0.86" />
              <path d="M242 656 H256 V660 H246 V666 H256 V670 H242 V666 H252 V660 H242 Z" opacity="0.68" />
            </g>
          )}
        </svg>
      )}

      {/* Drifting blocky clouds (Overworld) */}
      {animateSky && !isFireplace && (
        <div className="mc-clouds-band" aria-hidden="true">
          <div className="mc-cloud mc-cloud-1" />
          <div className="mc-cloud mc-cloud-2" />
          <div className="mc-cloud mc-cloud-3" />
        </div>
      )}

      <div className={`mc-pixel-grid ${isFireplace ? 'mc-pixel-grid--fireplace' : ''}`} />
      {animateSky && <VoxelParticlesCanvas variant={variant} />}
      <div className={`mc-vignette ${isFireplace ? 'mc-vignette--fireplace' : ''}`} />
    </div>
  );
});

MinecraftBackdrop.displayName = 'MinecraftBackdrop';
