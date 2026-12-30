import * as React from 'react';
import { Palette, Check } from 'lucide-react';
import { THEMES, useThemeStore } from '../../app/store/useThemeStore';
import { Button } from './button';
import { toast } from './toast';

interface ThemeSwitcherProps {
  compact?: boolean;
}

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const { theme, setTheme } = useThemeStore();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const currentMeta = THEMES.find((t) => t.id === theme) || THEMES[0];

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size={compact ? 'icon' : 'sm'}
        onClick={() => setOpen((v) => !v)}
        className={compact ? 'h-8 w-8 text-muted-foreground hover:text-foreground' : 'h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground'}
        title={`Theme: ${currentMeta.name}`}
        aria-label="Change theme"
        aria-expanded={open}
      >
        <Palette className="w-4 h-4 shrink-0" />
        {!compact && <span className="hidden xl:inline">{currentMeta.name}</span>}
      </Button>

      {open && (
        <div
          role="menu"
          className="fixed left-3 right-3 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-60 rounded-xl border border-border bg-popover p-1.5 shadow-2xl z-50 animate-in fade-in zoom-in-95"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Theme
          </div>
          <div className="space-y-0.5">
            {THEMES.map((item) => {
              const isSelected = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTheme(item.id);
                    setOpen(false);
                    toast('Theme changed', `Switched to ${item.name}.`, 'info');
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left transition-colors active:scale-[0.98] cursor-pointer ${
                    isSelected
                      ? 'bg-primary/12 text-foreground'
                      : 'text-foreground hover:bg-accent/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex items-center shrink-0">
                      {item.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-3.5 w-3.5 rounded-full border border-white/15 -ml-1 first:ml-0"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{item.name}</div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        {item.description}
                      </div>
                    </div>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
