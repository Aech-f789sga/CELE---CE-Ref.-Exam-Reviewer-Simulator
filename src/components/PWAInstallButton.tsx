import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, Share, PlusSquare, Check, X, Sparkles, ShieldCheck } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useTheme } from '../context/ThemeContext';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'pill' | 'banner' | 'card';
  className?: string;
  showIconOnly?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'pill',
  className = '',
  showIconOnly = false,
}) => {
  const { isInstallable, isInstalled, isStandalone, isIOS, install } = usePWAInstall();
  const { themeConfig } = useTheme();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);

  // If already running in standalone mode or installed, hide
  if (isStandalone || isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome) {
        setInstallSuccess(true);
        setTimeout(() => setInstallSuccess(false), 4000);
      }
    } else {
      // Show instructional modal (iOS Safari or Chromium menu instructions)
      setShowGuideModal(true);
    }
  };

  // Rendering based on variant
  return (
    <>
      {variant === 'navbar' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`relative flex items-center space-x-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl border text-xs font-semibold tracking-wide transition-all duration-200 shadow-sm cursor-pointer hover:scale-[1.02] ${className}`}
          style={{
            backgroundColor: themeConfig.accentBadge,
            borderColor: `${themeConfig.accent}55`,
            color: themeConfig.accent,
          }}
          title="Install CE Board Exam Reviewer app on your phone, tablet, or desktop for offline access"
        >
          <span className="relative flex h-2 w-2">
            <span
              className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
              style={{ backgroundColor: themeConfig.accent }}
            />
            <span
              className="relative inline-flex rounded-full h-2 w-2"
              style={{ backgroundColor: themeConfig.accent }}
            />
          </span>
          <Download className="w-3.5 h-3.5 shrink-0" style={{ color: themeConfig.accent }} />
          {!showIconOnly && <span className="hidden min-[1640px]:inline font-arnie whitespace-nowrap">Install App</span>}
        </button>
      )}

      {variant === 'pill' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl font-arnie text-xs font-bold tracking-wide shadow-md transition-all transform hover:-translate-y-0.5 cursor-pointer ${className}`}
          style={{
            backgroundColor: themeConfig.accent,
            color: themeConfig.accentText,
          }}
          title="Install app for offline past papers & calculator scratchpad"
        >
          <Download className="w-4 h-4" />
          <span>Install App (Offline Ready)</span>
        </button>
      )}

      {variant === 'card' && (
        <div
          className={`themed-card p-4 rounded-2xl border shadow-xl space-y-3 ${className}`}
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: `${themeConfig.accent}45`,
            color: themeConfig.textPrimary,
          }}
        >
          <div className="flex items-start space-x-3">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: themeConfig.accentBadge,
                borderColor: `${themeConfig.accent}45`,
                color: themeConfig.accent,
              }}
            >
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h4
                className="font-arnie text-sm font-bold flex items-center space-x-1.5"
                style={{ color: themeConfig.textPrimary }}
              >
                <span>Install for Offline Board Review</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                  PWA
                </span>
              </h4>
              <p className="text-xs leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                Launch instantly from home screen with zero browser bars, full offline past papers, and responsive scratchpad.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="w-full flex items-center justify-center space-x-2 py-2 px-4 rounded-xl text-xs font-bold font-arnie transition-all cursor-pointer shadow-sm hover:opacity-95"
            style={{
              backgroundColor: themeConfig.accent,
              color: themeConfig.accentText,
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install to Device</span>
          </button>
        </div>
      )}

      {/* Instructional Modal for iOS or manual install guidance */}
      {showGuideModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install CE Board Reviewer"
            onClick={() => setShowGuideModal(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 overflow-y-auto bg-black/70 backdrop-blur-md animate-in fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="themed-card relative w-full max-w-md max-h-[90vh] overflow-y-auto my-auto rounded-3xl border p-6 shadow-2xl space-y-5"
              style={{
                backgroundColor: themeConfig.bgCard,
                borderColor: themeConfig.border,
                color: themeConfig.textPrimary,
              }}
            >
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:opacity-80 transition cursor-pointer"
              style={{ color: themeConfig.textMuted }}
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3">
              <div
                className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: themeConfig.accentBadge,
                  borderColor: `${themeConfig.accent}45`,
                  color: themeConfig.accent,
                }}
              >
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-arnie text-lg font-bold" style={{ color: themeConfig.textPrimary }}>
                  Install CE Board Reviewer
                </h3>
                <span className="text-xs font-semibold" style={{ color: themeConfig.accent }}>
                  Progressive Web App (PWA)
                </span>
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-xs leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                <p>
                  Follow these 2 quick steps in <strong style={{ color: themeConfig.textPrimary }}>Apple Safari</strong> to install to your iPhone or iPad home screen:
                </p>
                <div
                  className="space-y-2.5 p-3.5 rounded-2xl border"
                  style={{
                    backgroundColor: themeConfig.bgCardSubtle,
                    borderColor: themeConfig.border,
                  }}
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-7 h-7 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shrink-0 text-blue-300">
                      <Share className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold" style={{ color: themeConfig.textPrimary }}>Step 1:</span> Tap the <strong className="text-blue-400">Share</strong> icon at the bottom of Safari.
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-300">
                      <PlusSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-semibold" style={{ color: themeConfig.textPrimary }}>Step 2:</span> Scroll down and tap <strong className="text-emerald-400">"Add to Home Screen"</strong>.
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 text-[11px]" style={{ color: themeConfig.textMuted }}>
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Works completely offline with fast launch and no App Store download required.</span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs leading-relaxed" style={{ color: themeConfig.textSecondary }}>
                <p>To install directly on Chrome, Edge, Brave or Android:</p>
                <div
                  className="space-y-2.5 p-3.5 rounded-2xl border"
                  style={{
                    backgroundColor: themeConfig.bgCardSubtle,
                    borderColor: themeConfig.border,
                  }}
                >
                  <div className="flex items-center space-x-3">
                    <div
                      className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 font-bold font-mono"
                      style={{
                        backgroundColor: themeConfig.accentBadge,
                        borderColor: `${themeConfig.accent}45`,
                        color: themeConfig.accent,
                      }}
                    >
                      1
                    </div>
                    <div>
                      Look for the <strong style={{ color: themeConfig.accent }}>Install icon</strong> (computer with down arrow) in your browser address bar.
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center shrink-0 text-cyan-300 font-bold font-mono">
                      2
                    </div>
                    <div>
                      Or open browser menu <strong style={{ color: themeConfig.textPrimary }}>(⋮)</strong> and click <strong className="text-cyan-400">"Install CE Board Exam Reviewer"</strong> or <strong className="text-cyan-400">"Add to Home screen"</strong>.
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 text-[11px]" style={{ color: themeConfig.textMuted }}>
                  <Sparkles className="w-4 h-4 shrink-0" style={{ color: themeConfig.accent }} />
                  <span>Runs full-screen, caches all 2011–2025 question banks, and preserves all exam notes offline.</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: themeConfig.bgCardSubtle,
                borderColor: themeConfig.border,
                color: themeConfig.textPrimary,
              }}
            >
              Got it
            </button>
            </div>
          </div>,
          document.body
        )}

      {/* Success toast if installation completes */}
      {installSuccess &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-6 right-6 z-[120] flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-bold shadow-2xl animate-in slide-in-from-bottom-3">
            <Check className="w-4 h-4" />
            <span>CE Board Exam App Installed Successfully!</span>
          </div>,
          document.body
        )}
    </>
  );
};
