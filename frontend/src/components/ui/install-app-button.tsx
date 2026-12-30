import * as React from 'react';
import { Download, Smartphone, Share, PlusSquare, CheckCircle2, X } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { Button } from './button';
import { Modal } from './modal';
import { toast } from './toast';

interface InstallAppButtonProps {
  variant?: 'outline' | 'primary' | 'ghost' | 'subtle';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  label?: string;
  compact?: boolean;
  className?: string;
}

export function InstallAppButton({
  variant = 'outline',
  size = 'sm',
  label = 'Download App',
  compact = false,
  className
}: InstallAppButtonProps) {
  const { isInstalled, isIos, promptInstall } = usePwaInstall();
  const [showGuide, setShowGuide] = React.useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-500 font-medium px-2.5 py-1.5">
        <CheckCircle2 className="w-3.5 h-3.5" /> App Installed
      </span>
    );
  }

  const handleClick = async () => {
    const result = await promptInstall();
    if (result === 'accepted') {
      toast('App Installed', 'AI WORK OS was added to your home screen.', 'success');
    } else if (result === 'ios' || result === 'manual') {
      setShowGuide(true);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={compact ? 'icon' : size}
        onClick={handleClick}
        className={className}
        title="Install AI WORK OS mobile/desktop app"
        aria-label="Download App"
      >
        <Download className="w-4 h-4 shrink-0" />
        {!compact && <span>{label}</span>}
      </Button>

      <Modal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install AI WORK OS"
        description="Run AI WORK OS full-screen like a native app with instant load times."
        maxWidth="sm"
      >
        <div className="space-y-4 pt-1 text-xs">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-accent/40 border border-border/70">
            <img
              src="/icon-192.png"
              alt="AI WORK OS Icon"
              width={44}
              height={44}
              className="rounded-xl shrink-0"
            />
            <div>
              <div className="font-semibold text-foreground">AI WORK OS</div>
              <div className="text-[11px] text-muted-foreground">
                Fast standalone app · No app store needed
              </div>
            </div>
          </div>

          {isIos ? (
            <ol className="space-y-2.5 text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <span className="h-5 w-5 rounded-full bg-primary/15 text-primary font-semibold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>
                  Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-foreground" />{' '}
                  <strong className="text-foreground">Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="h-5 w-5 rounded-full bg-primary/15 text-primary font-semibold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>
                  Scroll down and tap{' '}
                  <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-foreground" />{' '}
                  <strong className="text-foreground">Add to Home Screen</strong>.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <span className="h-5 w-5 rounded-full bg-primary/15 text-primary font-semibold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>
                  Open your browser menu (<strong className="text-foreground">⋮</strong> in Chrome/Edge).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="h-5 w-5 rounded-full bg-primary/15 text-primary font-semibold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>
                  Tap <strong className="text-foreground">Install app</strong> or{' '}
                  <strong className="text-foreground">Add to Home screen</strong>.
                </span>
              </li>
            </ol>
          )}

          <div className="flex justify-end pt-2 border-t border-border/70">
            <Button size="sm" onClick={() => setShowGuide(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function MobileInstallBanner() {
  const { isInstalled, isDismissed, dismissBanner } = usePwaInstall();

  if (isInstalled || isDismissed) return null;

  return (
    <div className="md:hidden mb-4 flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border border-border/80 bg-card">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="h-8 w-8 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
          <Smartphone className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-foreground truncate">Get the mobile app</div>
          <div className="text-[10px] text-muted-foreground truncate">Faster launch & full-screen mode</div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <InstallAppButton variant="primary" size="sm" label="Install" className="h-7 px-2.5 text-[11px]" />
        <button
          type="button"
          onClick={dismissBanner}
          className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer"
          aria-label="Dismiss install banner"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
