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
} from 'lucide-react';
import { useMinecraftAudio } from '../context/MinecraftAudioContext';
import {
  getMinecraftWallpaperMode,
  MINECRAFT_WALLPAPER_EVENT,
  type MinecraftWallpaperMode,
} from './MinecraftBackdrop';

const REDSTONE = '#fa3e4e';

const BlockToggle: React.FC<{
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
  accent: string;
  accentBg: string;
  offBorder: string;
}> = ({ on, onChange, disabled, label, accent, accentBg, offBorder }) => (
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
      backgroundColor: on ? accentBg : 'rgba(255,255,255,0.06)',
      border: `2px solid ${on ? accent : offBorder}`,
      borderRadius: 3,
      boxShadow: 'inset 1px 1px 0 rgba(255,255,255,0.12), inset -1px -1px 0 rgba(0,0,0,0.5)',
    }}
  >
    <span
      className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3 transition-all duration-150"
      style={{
        left: on ? 'calc(100% - 17px)' : '2px',
        backgroundColor: on ? accent : '#968788',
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
  accent: string;
  hintColor: string;
}> = ({ icon, label, hint, children, dimmed, accent, hintColor }) => (
  <div
    className="flex items-center justify-between gap-3 py-2 transition-opacity"
    style={{ opacity: dimmed ? 0.42 : 1 }}
  >
    <div className="flex items-center gap-2 min-w-0">
      <span style={{ color: accent }} className="shrink-0">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-bold tracking-wider uppercase text-white leading-tight">
          {label}
        </div>
        {hint && (
          <div className="text-[10px] truncate" style={{ color: hintColor }}>
            {hint}
          </div>
        )}
      </div>
    </div>
    {children}
  </div>
);

export const MinecraftAudioPanel: React.FC = () => {
  const {
    settings,
    blocked,
    isPlaying,
    hasModMusic,
    hasModSfx,
    modName,
    variant,
    setMusic,
    setSfx,
    setHover,
    setTyping,
    setVolume,
  } = useMinecraftAudio();

  const isFireplace = variant === 'minecraft_fireplace';
  const accent = isFireplace ? '#f59e0b' : '#52c445';
  const accentBg = isFireplace ? 'rgba(245, 158, 11, 0.24)' : 'rgba(82, 196, 69, 0.22)';
  const panelBg = isFireplace ? 'rgba(26, 17, 11, 0.99)' : 'rgba(15, 22, 16, 0.99)';
  const headerBg = isFireplace ? '#261810' : '#19241b';
  const borderCol = isFireplace ? '#593b26' : '#3f5f43';
  const dividerCol = isFireplace ? '#3d281a' : '#2d4430';
  const mutedText = isFireplace ? '#c4a386' : '#8ba68e';
  const titleText = isFireplace ? '#fdf4e7' : '#e6f7e4';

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
            backgroundColor: panelBg,
            borderColor: borderCol,
            borderRadius: 6,
            boxShadow:
              'inset 2px 2px 0 rgba(255,255,255,0.08), inset -2px -2px 0 rgba(0,0,0,0.55), 0 22px 50px -18px rgba(0,0,0,0.9)',
          }}
        >
          <div
            className="flex items-center justify-between px-3 py-2 border-b"
            style={{ borderColor: dividerCol, backgroundColor: headerBg }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <AudioLines className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
              <span
                className="text-[11px] font-bold tracking-wider uppercase truncate"
                style={{ color: titleText }}
              >
                {modName || (isFireplace ? 'Minecraft Sound: Fireplace' : 'Minecraft GX')}
              </span>
              <span
                className="text-[9px] font-mono px-1.5 py-0.5 border shrink-0"
                style={{
                  color: blocked ? REDSTONE : isPlaying ? accent : mutedText,
                  borderColor: blocked ? REDSTONE : isPlaying ? accent : borderCol,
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
              className="p-1 hover:text-white cursor-pointer"
              style={{ color: mutedText }}
              aria-label="Close Minecraft panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="px-3 py-1.5">
            <Row
              icon={<Music2 className="w-3.5 h-3.5" />}
              label="Soundtrack"
              hint={
                hasModMusic
                  ? isFireplace
                    ? 'Hearth crackle & cozy piano'
                    : 'Overworld ambient track'
                  : 'Ambient synth track'
              }
              accent={accent}
              hintColor={mutedText}
            >
              <BlockToggle
                on={settings.music}
                onChange={setMusic}
                label="Toggle Minecraft soundtrack"
                accent={accent}
                accentBg={accentBg}
                offBorder={borderCol}
              />
            </Row>

            <div className="flex items-center gap-2 pb-2.5">
              <VolumeIcon className="w-3.5 h-3.5 shrink-0" style={{ color: mutedText }} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={settings.volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                data-no-sfx="true"
                aria-label="Minecraft master volume"
                className="w-full h-1.5 appearance-none cursor-pointer"
                style={{
                  accentColor: accent,
                  backgroundColor: dividerCol,
                  borderRadius: 2,
                }}
              />
              <span className="text-[10px] font-mono w-7 text-right shrink-0" style={{ color: mutedText }}>
                {Math.round(settings.volume * 100)}
              </span>
            </div>

            <div className="h-px w-full" style={{ backgroundColor: dividerCol }} />

            <Row
              icon={<Power className="w-3.5 h-3.5" />}
              label="Sound effects"
              hint={
                hasModSfx
                  ? isFireplace
                    ? 'Oakwood & hearth clicks'
                    : 'Block tactile clicks'
                  : 'Built-in SFX'
              }
              accent={accent}
              hintColor={mutedText}
            >
              <BlockToggle
                on={settings.sfx}
                onChange={setSfx}
                label="Toggle Minecraft SFX"
                accent={accent}
                accentBg={accentBg}
                offBorder={borderCol}
              />
            </Row>
            <Row
              icon={<MousePointer2 className="w-3.5 h-3.5" />}
              label="Hover clicks"
              hint="on button focus"
              dimmed={!settings.sfx}
              accent={accent}
              hintColor={mutedText}
            >
              <BlockToggle
                on={settings.hover}
                onChange={setHover}
                disabled={!settings.sfx}
                label="Toggle hover sounds"
                accent={accent}
                accentBg={accentBg}
                offBorder={borderCol}
              />
            </Row>
            <Row
              icon={<Keyboard className="w-3.5 h-3.5" />}
              label="Keystrokes"
              hint="scratchpad & inputs"
              dimmed={!settings.sfx}
              accent={accent}
              hintColor={mutedText}
            >
              <BlockToggle
                on={settings.typing}
                onChange={setTyping}
                disabled={!settings.sfx}
                label="Toggle typing sounds"
                accent={accent}
                accentBg={accentBg}
                offBorder={borderCol}
              />
            </Row>

            <div className="h-px w-full" style={{ backgroundColor: dividerCol }} />

            <Row
              icon={<Film className="w-3.5 h-3.5" />}
              label="Backdrop"
              hint={isFireplace ? 'Hearth or cabin' : 'Sky or mod media'}
              accent={accent}
              hintColor={mutedText}
            >
              <div className="flex shrink-0">
                {(
                  [
                    { id: 'live', label: 'Mod', icon: <Film className="w-3 h-3" /> },
                    { id: 'still', label: 'Still', icon: <ImageIcon className="w-3 h-3" /> },
                    {
                      id: 'voxel',
                      label: isFireplace ? 'Hearth' : 'Sky',
                      icon: <Sparkles className="w-3 h-3" />,
                    },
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
                        color: active ? '#140b04' : mutedText,
                        backgroundColor: active ? accent : isFireplace ? '#1c120b' : '#141d15',
                        border: `1px solid ${active ? accent : dividerCol}`,
                      }}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </Row>
          </div>

          <div
            className="px-3 py-2 border-t text-[10px] leading-relaxed"
            style={{ borderColor: dividerCol, color: mutedText }}
          >
            {blocked
              ? `Click anywhere on the page to start the ${isFireplace ? 'Minecraft Fireplace' : 'Minecraft'} soundtrack.`
              : isFireplace
                ? 'Minecraft Sound: Fireplace by Starmt19 · real mod wallpaper & looping soundtrack.'
                : 'Minecraft GX mod bundled in repo · Overworld backdrop & block audio.'}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-no-sfx="true"
          className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase border-2 shadow-xl transition-transform hover:scale-[1.03] cursor-pointer"
          style={{
            backgroundColor: panelBg,
            borderColor: borderCol,
            color: titleText,
            borderRadius: 5,
            boxShadow:
              'inset 1px 1px 0 rgba(255,255,255,0.12), inset -1px -1px 0 rgba(0,0,0,0.5), 0 8px 20px rgba(0,0,0,0.5)',
          }}
          title="Minecraft audio & wallpaper controls"
        >
          <AudioLines className="w-3.5 h-3.5" style={{ color: accent }} />
          <span>{isFireplace ? 'Minecraft Fireplace' : 'Minecraft'}</span>
          <span
            className="w-2 h-2"
            style={{
              backgroundColor: isPlaying ? accent : blocked ? REDSTONE : mutedText,
              borderRadius: 1,
            }}
          />
        </button>
      )}
    </div>
  );
};
