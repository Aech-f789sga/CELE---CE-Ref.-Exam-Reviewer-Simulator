import React, { memo, useEffect, useRef, useState } from 'react';
import {
  GX_MOD_UPDATED_EVENT,
  loadCachedGxMod,
  resolveCachedModAsset,
} from '../services/gxModCache';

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
  kind: 'xp' | 'ember' | 'dust';
  phase: number;
}

/** Lightweight square pixel XP orbs & warm torch embers drifting slowly across the backdrop. */
const VoxelParticlesCanvas: React.FC = () => {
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

    const spawn = (): Particle => {
      const roll = Math.random();
      const kind: Particle['kind'] = roll < 0.45 ? 'xp' : roll < 0.72 ? 'ember' : 'dust';
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -(0.18 + Math.random() * 0.35),
        size: kind === 'dust' ? 3 : 4 + Math.floor(Math.random() * 3),
        alpha: 0.25 + Math.random() * 0.45,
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
      const count = w < 640 ? 22 : 42;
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
        p.x += p.vx + Math.sin(t * 0.001 + p.phase) * 0.14;
        p.y += p.vy;

        if (p.y < -12) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < -12) p.x = w + 10;
        if (p.x > w + 12) p.x = -10;

        const flicker = 0.75 + 0.25 * Math.sin(t * 0.004 + p.phase);
        ctx.globalAlpha = p.alpha * flicker;
        if (p.kind === 'xp') {
          ctx.fillStyle = '#7dff3a';
        } else if (p.kind === 'ember') {
          ctx.fillStyle = '#ffaa33';
        } else {
          ctx.fillStyle = '#4ec445';
        }
        // Crisp square pixel blocks (no rounded arcs)
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      ctx.globalAlpha = 1;
    };

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="mc-particles" aria-hidden="true" />;
};

interface ResolvedModMedia {
  videoUrl?: string;
  mobileVideoUrl?: string;
  stillUrl?: string;
}

export const MinecraftBackdrop: React.FC<{ className?: string }> = memo(({ className = '' }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reduced = prefersReducedMotion();
  const [mode, setMode] = useState<MinecraftWallpaperMode>(() => getMinecraftWallpaperMode());
  const [media, setMedia] = useState<ResolvedModMedia>({});

  useEffect(() => {
    let urls: string[] = [];
    const loadMedia = async () => {
      const pkg = await loadCachedGxMod('minecraft');
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = [];
      if (!pkg) {
        setMedia({});
        return;
      }

      const wp = pkg.manifest.wallpaper.dark || pkg.manifest.wallpaper.light;
      if (!wp) {
        setMedia({});
        return;
      }

      const makeUrl = (path?: string) => {
        const asset = resolveCachedModAsset(pkg, path);
        if (!asset) return undefined;
        const u = URL.createObjectURL(asset.blob);
        urls.push(u);
        return u;
      };

      const isVideoPath = (p?: string) => Boolean(p && /\.(webm|mp4|mov)$/i.test(p));
      const mainUrl = makeUrl(wp.image);
      const mobileUrl = makeUrl(wp.imageMobile);
      const firstFrameUrl = makeUrl(wp.firstFrame);

      setMedia({
        videoUrl: isVideoPath(wp.image) ? mainUrl : undefined,
        mobileVideoUrl: isVideoPath(wp.imageMobile) ? mobileUrl : undefined,
        stillUrl: !isVideoPath(wp.image) ? mainUrl || firstFrameUrl : firstFrameUrl,
      });
    };

    void loadMedia();

    const onUpdated = () => {
      void loadMedia();
    };
    const onModeChange = () => {
      setMode(getMinecraftWallpaperMode());
    };
    window.addEventListener(GX_MOD_UPDATED_EVENT, onUpdated);
    window.addEventListener(MINECRAFT_WALLPAPER_EVENT, onModeChange);

    return () => {
      window.removeEventListener(GX_MOD_UPDATED_EVENT, onUpdated);
      window.removeEventListener(MINECRAFT_WALLPAPER_EVENT, onModeChange);
      urls.forEach((u) => URL.revokeObjectURL(u));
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
  }, [media.videoUrl]);

  const showLiveVideo = mode === 'live' && Boolean(media.videoUrl || media.mobileVideoUrl);
  const showStillImage = !showLiveVideo && mode !== 'voxel' && Boolean(media.stillUrl);

  return (
    <div className={`mc-backdrop ${className}`} aria-hidden="true">
      {/* Default Overworld twilight & voxel mountain skyline (always underneath as seamless base) */}
      <div className="mc-sky-base" />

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

      {/* Synced Opera GX Drive mod video or static wallpaper */}
      {showLiveVideo && (
        <video
          ref={videoRef}
          className="mc-mod-media"
          poster={media.stillUrl}
          autoPlay={!reduced}
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
        >
          {media.mobileVideoUrl && (
            <source src={media.mobileVideoUrl} media="(max-width: 820px)" />
          )}
          {media.videoUrl && <source src={media.videoUrl} />}
        </video>
      )}
      {showStillImage && media.stillUrl && (
        <img
          src={media.stillUrl}
          alt=""
          className="mc-mod-media"
          referrerPolicy="no-referrer"
        />
      )}

      {/* Pixel block grid, floating XP/ember motes, and contrast-preserving vignette */}
      <div className="mc-pixel-grid" />
      {!reduced && <VoxelParticlesCanvas />}
      <div className="mc-vignette" />
    </div>
  );
});

MinecraftBackdrop.displayName = 'MinecraftBackdrop';
