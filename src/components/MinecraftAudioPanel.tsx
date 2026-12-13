import React, { useEffect, useState } from 'react';
import {
  AudioLines,
  Film,
  Image as ImageIcon,
  Keyboard,
  MousePointer2,
  Music2,
  Power,
  Sparkles,
  Volume1,
  Volume2,
  VolumeX,
  X,
  FolderSync,
} from 'lucide-react';
import { useMinecraftAudio } from '../context/MinecraftAudioContext';
import {
  getMinecraftWallpaperMode,
  MINECRAFT_WALLPAPER_EVENT,
  type MinecraftWallpaperMode,
} from './MinecraftBackdrop';

const EMERALD = '#52c445';
const GOLD = '#f5b942';
const REDSTONE = '#fa3e4e';
const PANEL = 'rgba(15, 22, 16, 0.99)';

const BlockToggle: React.FC<{
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
}> = ({ on, onChange, disabled, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    data-no-sfx="true"
    disabled={disabled}
    onClick={() => onChange(!on)}
    className="relative shrink-0 w-11 h-5 transition-colors duration-150 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
    style={{
      backgroundColor: on ? 'rgba(82, 196, 69, 0.22)' : 'rgba(255,255,255,0.06)',
      border: `2px solid ${on ? EMERALD : '#3a4d3c'}`,
      borderRadius: 3,
      boxShadow: 'inset 1px 1px 0 rgba(255,255,255,0.12), inset -1px -1px 0 rgba(0,0,0,0.5)',
    }}
  >
    <span
      className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3 transition-all duration-150"
      style={{
        left: on ? 'calc(100% - 17px)' : '2px',
        backgroundColor: on ? EMERALD : '#7f9682',
        borderRadius: 2,
      }}
    />
  </button>
);

const Row: React.FC<{
  icon: React.ReactNode;
  label: string;
  hint?: string;
  children: React.ReactNode;
  dimmed?: boolean;
}> = ({ icon, label, hint, children, dimmed }) => (
  <div
    className="flex items-center justify-between gap-3 py-2 transition-opacity"
    style={{ opacity: dimmed ? 0.42 : 1 }}
  >
    <div className="flex items-center gap-2 min-w-0">
      <span style={{ color: EMERALD }} className="shrink-0">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-bold tracking-wider uppercase text-white leading-tight">
          {label}
        </div>
        {hint && (
          <div className="text-[10px] text-[#8ba68e] truncate">
            {hint}
          </div>
        )}
      </div>
    </div>
    {children}
  </div>
);

export const MinecraftAudioPanel: React.FC<{ onOpenDriveSync?: () => void }> = ({
  onOpenDriveSync,
}) => {
  const {
    settings,
    blocked,
    isPlaying,
    hasModMusic,
    hasModSfx,
    modName,
    setMusic,
    setSfx,
    setHover,
    setTyping,
    setVolume,
  } = useMinecraftAudio();

  const [open, setOpen] = useState(false);
  const [wallpaper, setWallpaper] = useState<MinecraftWallpaperMode>(() =>
    getMinecraftWallpaperMode()
  );

  useEffect(() => {
    try {
      localStorage.setItem('ce_minecraft_wallpaper', wallpaper);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(MINECRAFT_WALLPAPER_EVENT));
  }, [wallpaper]);

  const VolumeIcon = settings.volume === 0 ? VolumeX : settings.volume < 0.5 ? Volume1 : Volume2;

  return (
    <div className={`fixed bottom-4 right-4 ${open ? 'z-50' : 'z-40'} flex flex-col items-end`}>
      {open ? (
        <div
          className="w-[19.5rem] max-w-[calc(100vw-2rem)] border-2 shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-200"
          style={{
            backgroundColor: PANEL,
            borderColor: '#3f5f43',
            borderRadius: 6,
            boxShadow:
              'inset 2px 2px 0 rgba(255,255,255,0.08), inset -2px -2px 0 rgba(0,0,0,0.55), 0 22px 50px -18px rgba(0,0,0,0.9)',
          }}
        >
          <div
            className="flex items-center justify-between px-3 py-2 border-b"
            style={{ borderColor: '#2d4430', backgroundColor: '#19241b' }}
          >
            <div className="flex items-center gap-2">
              <AudioLines className="w-3.5 h-3.5" style={{ color: EMERALD }} />
              <span
                className="text-[11px] font-bold tracking-wider uppercase"
                style={{ color: '#e6f7e4' }}
              >
                {modName || 'Minecraft GX'}
              </span>
              <span
                className="text-[9px] font-mono px-1.5 py-0.5 border"
                style={{
                  color: blocked ? REDSTONE : isPlaying ? EMERALD : '#8ba68e',
                  borderColor: blocked ? REDSTONE : isPlaying ? EMERALD : '#3f5f43',
                  borderRadius: 3,
                }}
              >
                {blocked ? 'BLOCKED' : isPlaying ? (hasModMusic ? 'MOD' : 'AMBIENT') : 'IDLE'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              data-no-sfx="true"
              className="p-1 text-[#8ba68e] hover:text-white cursor-pointer"
              aria-label="Close Minecraft panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="px-3 py-1.5">
            <Row
              icon={<Music2 className="w-3.5 h-3.5" />}
              label="Soundtrack"
              hint={hasModMusic ? 'Drive GX mod music' : 'Overworld ambient synth'}
            >
              <BlockToggle on={settings.music} onChange={setMusic} label="Toggle Minecraft soundtrack" />
            </Row>

            <div className="flex items-center gap-2 pb-2.5">
              <VolumeIcon className="w-3.5 h-3.5 shrink-0 text-[#8ba68e]" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={settings.volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                data-no-sfx="true"
                aria-label="Minecraft master volume"
                className="w-full h-1.5 appearance-none cursor-pointer bg-[#2a3b2c]"
                style={{ accentColor: EMERALD, borderRadius: 2 }}
              />
              <span className="text-[10px] font-mono w-7 text-right shrink-0 text-[#a5bfa7]">
                {Math.round(settings.volume * 100)}
              </span>
            </div>

            <div className="h-px w-full bg-[#2a3d2d]" />

            <Row
              icon={<Power className="w-3.5 h-3.5" />}
              label="Sound effects"
              hint={hasModSfx ? 'Drive mod SFX pack' : 'Block tactile clicks'}
            >
              <BlockToggle on={settings.sfx} onChange={setSfx} label="Toggle Minecraft SFX" />
            </Row>
            <Row
              icon={<MousePointer2 className="w-3.5 h-3.5" />}
              label="Hover clicks"
              hint="on button focus"
              dimmed={!settings.sfx}
            >
              <BlockToggle
                on={settings.hover}
                onChange={setHover}
                disabled={!settings.sfx}
                label="Toggle hover sounds"
              />
            </Row>
            <Row
              icon={<Keyboard className="w-3.5 h-3.5" />}
              label="Keystrokes"
              hint="scratchpad & inputs"
              dimmed={!settings.sfx}
            >
              <BlockToggle
                on={settings.typing}
                onChange={setTyping}
                disabled={!settings.sfx}
                label="Toggle typing sounds"
              />
            </Row>

            <div className="h-px w-full bg-[#2a3d2d]" />

            <Row icon={<Film className="w-3.5 h-3.5" />} label="Backdrop" hint="Sky or mod media">
              <div className="flex shrink-0">
                {(
                  [
                    { id: 'live', label: 'Mod', icon: <Film className="w-3 h-3" /> },
                    { id: 'still', label: 'Still', icon: <ImageIcon className="w-3 h-3" /> },
                    { id: 'voxel', label: 'Sky', icon: <Sparkles className="w-3 h-3" /> },
                  ] as const
                ).map((opt) => {
                  const active = wallpaper === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-no-sfx="true"
                      onClick={() => setWallpaper(opt.id)}
                      aria-pressed={active}
                      className="flex items-center gap-1 px-1.5 py-1 text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                      style={{
                        color: active ? '#081408' : '#9eb8a0',
                        backgroundColor: active ? EMERALD : '#141d15',
                        border: `1px solid ${active ? EMERALD : '#364d38'}`,
                      }}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </Row>

            {onOpenDriveSync && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenDriveSync();
                }}
                className="mt-1.5 mb-1 w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'rgba(82, 196, 69, 0.14)',
                  borderColor: 'rgba(82, 196, 69, 0.45)',
                  color: '#c8f7c2',
                  borderRadius: 4,
                }}
              >
                <FolderSync className="w-3.5 h-3.5" style={{ color: GOLD }} />
                <span>{hasModMusic || hasModSfx ? 'Manage Drive q Mod' : 'Sync Mod from Drive q'}</span>
              </button>
            )}
          </div>

          <div
            className="px-3 py-2 border-t text-[10px] leading-relaxed"
            style={{ borderColor: '#2d4430', color: '#8ba68e' }}
          >
            {blocked
              ? 'Click anywhere on the page to start the Minecraft soundtrack.'
              : hasModMusic || hasModSfx
              ? 'Drive q Minecraft mod active · cached locally for instant playback.'
              : 'Built-in Overworld mode · connect Google Drive q in Theme settings for custom GX mod media.'}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-no-sfx="true"
          className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase border-2 shadow-xl transition-transform hover:scale-[1.03] cursor-pointer"
          style={{
            backgroundColor: PANEL,
            borderColor: '#48734c',
            color: '#d9fad5',
            borderRadius: 5,
            boxShadow:
              'inset 1px 1px 0 rgba(255,255,255,0.12), inset -1px -1px 0 rgba(0,0,0,0.5), 0 8px 20px rgba(0,0,0,0.5)',
          }}
          title="Minecraft audio & wallpaper controls"
        >
          <AudioLines className="w-3.5 h-3.5" style={{ color: EMERALD }} />
          <span>Minecraft</span>
          <span
            className="w-2 h-2"
            style={{
              backgroundColor: isPlaying ? EMERALD : blocked ? REDSTONE : '#6f8772',
              borderRadius: 1,
            }}
          />
        </button>
      )}
    </div>
  );
};
