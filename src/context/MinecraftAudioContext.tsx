import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_MINECRAFT_AUDIO,
  loadMinecraftAudioSettings,
  minecraftAudio,
  type MinecraftAudioSettings,
} from '../audio/minecraftAudio';
import type { MinecraftModVariant } from '../data/minecraftMod';

interface MinecraftAudioContextType {
  settings: MinecraftAudioSettings;
  blocked: boolean;
  isPlaying: boolean;
  hasModMusic: boolean;
  hasModSfx: boolean;
  modName: string;
  variant: MinecraftModVariant;
  setMusic: (on: boolean) => void;
  setSfx: (on: boolean) => void;
  setHover: (on: boolean) => void;
  setTyping: (on: boolean) => void;
  setVolume: (v: number) => void;
}

const MinecraftAudioContext = createContext<MinecraftAudioContextType | undefined>(undefined);

const INTERACTIVE = 'button, a, [role="button"], summary, label[for], input[type="checkbox"]';

export const MinecraftAudioProvider: React.FC<{
  active: boolean;
  variant?: MinecraftModVariant;
  children: React.ReactNode;
}> = ({ active, variant = 'minecraft', children }) => {
  const [settings, setSettings] = useState<MinecraftAudioSettings>(() =>
    loadMinecraftAudioSettings()
  );
  const [blocked, setBlocked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasModMusic, setHasModMusic] = useState(false);
  const [hasModSfx, setHasModSfx] = useState(false);
  const [modName, setModName] = useState('Minecraft GX');

  useEffect(() => {
    minecraftAudio.init();
    const syncMeta = () => {
      setHasModMusic(minecraftAudio.hasModMusic);
      setHasModSfx(minecraftAudio.hasModSfx);
      setModName(minecraftAudio.modName);
    };
    syncMeta();

    const unsubscribe = minecraftAudio.subscribe((next) => {
      setSettings(next);
      syncMeta();
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    minecraftAudio.setVariant(variant);
    setHasModMusic(minecraftAudio.hasModMusic);
    setHasModSfx(minecraftAudio.hasModSfx);
    setModName(minecraftAudio.modName);
  }, [variant]);

  useEffect(() => {
    minecraftAudio.setActive(active);
    if (!active) {
      minecraftAudio.stopAll();
      setIsPlaying(false);
      return;
    }

    const tryStart = () => {
      minecraftAudio.setVariant(variant);
      minecraftAudio.unlock();
      window.setTimeout(() => {
        setBlocked(minecraftAudio.blocked);
        setIsPlaying(minecraftAudio.isPlayingMusic);
      }, 250);
    };

    tryStart();
    const onFirstGesture = () => tryStart();
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [active, variant]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setBlocked(minecraftAudio.blocked);
      setIsPlaying(minecraftAudio.isPlayingMusic);
      setHasModMusic(minecraftAudio.hasModMusic);
      setHasModSfx(minecraftAudio.hasModSfx);
      setModName(minecraftAudio.modName);
    }, 1500);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const isOptedOut = (el: Element | null) =>
      !!el && (el as HTMLElement).closest('[data-no-sfx="true"]') !== null;

    const onPointerOver = (e: PointerEvent) => {
      const target = (e.target as Element | null)?.closest(INTERACTIVE);
      if (!target || isOptedOut(target)) return;
      const from = e.relatedTarget as Node | null;
      if (from && target.contains(from)) return;
      minecraftAudio.hover();
    };

    const onClick = (e: MouseEvent) => {
      const target = (e.target as Element | null)?.closest(INTERACTIVE);
      if (!target || isOptedOut(target)) return;
      minecraftAudio.click();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      const tag = el.tagName;
      const typing =
        tag === 'TEXTAREA' ||
        (tag === 'INPUT' &&
          !['checkbox', 'radio', 'range', 'button', 'submit', 'file'].includes(
            (el as HTMLInputElement).type
          )) ||
        el.isContentEditable;
      if (typing) minecraftAudio.key(e.key);
    };

    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [active]);

  const value = useMemo<MinecraftAudioContextType>(
    () => ({
      settings,
      blocked,
      isPlaying,
      hasModMusic,
      hasModSfx,
      modName,
      variant,
      setMusic: (on) => minecraftAudio.setMusic(on),
      setSfx: (on) => minecraftAudio.setSfx(on),
      setHover: (on) => minecraftAudio.setHover(on),
      setTyping: (on) => minecraftAudio.setTyping(on),
      setVolume: (v) => minecraftAudio.setVolume(v),
    }),
    [settings, blocked, isPlaying, hasModMusic, hasModSfx, modName, variant]
  );

  return (
    <MinecraftAudioContext.Provider value={value}>{children}</MinecraftAudioContext.Provider>
  );
};

export const useMinecraftAudio = (): MinecraftAudioContextType => {
  const ctx = useContext(MinecraftAudioContext);
  if (!ctx) {
    return {
      settings: DEFAULT_MINECRAFT_AUDIO,
      blocked: false,
      isPlaying: false,
      hasModMusic: false,
      hasModSfx: false,
      modName: 'Minecraft GX',
      variant: 'minecraft',
      setMusic: () => {},
      setSfx: () => {},
      setHover: () => {},
      setTyping: () => {},
      setVolume: () => {},
    };
  }
  return ctx;
};
