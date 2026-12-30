import * as React from 'react';
import {
  ShieldCheck,
  CreditCard,
  Key,
  Palette,
  Building2,
  Save,
  Check,
  Lock,
  AlertCircle
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Tabs } from '../components/ui/tabs';
import { toast } from '../components/ui/toast';
import { apiClient } from '../lib/apiClient';
import { useAuthStore } from '../app/store/useAuthStore';
import { useThemeStore, THEMES } from '../app/store/useThemeStore';
import { InstallAppButton } from '../components/ui/install-app-button';

interface OrgDetails {
  id: string;
  name: string;
  slug: string;
  plan?: string;
  settings?: Record<string, any>;
  _count?: {
    memberships?: number;
    workspaces?: number;
    projects?: number;
  };
}

export function SettingsPage() {
  const { activeTenant, user } = useAuthStore();
  const { theme, setTheme } = useThemeStore();

  const role = activeTenant?.role || '';
  const canManageOrg =
    Boolean(user?.isSuperAdmin) || role === 'OWNER' || role === 'ADMIN' || role === 'SUPER_ADMIN';

  const [activeTab, setActiveTab] = React.useState('general');
  const [loadingOrg, setLoadingOrg] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [orgDetails, setOrgDetails] = React.useState<OrgDetails | null>(null);

  const [orgName, setOrgName] = React.useState(activeTenant?.name || '');
  const [geminiApiKey, setGeminiApiKey] = React.useState('');
  const [temperature, setTemperature] = React.useState('0.2');
  const [savingOrg, setSavingOrg] = React.useState(false);
  const [savingAi, setSavingAi] = React.useState(false);

  const tabs = [
    { id: 'general', label: 'Organization', icon: <Building2 /> },
    { id: 'billing', label: 'Billing & Plan', icon: <CreditCard /> },
    { id: 'security', label: 'Security & Auth', icon: <ShieldCheck /> },
    { id: 'ai', label: 'AI & Gemini Keys', icon: <Key /> },
    { id: 'appearance', label: 'Appearance', icon: <Palette /> }
  ];

  // Load real organization details & settings from backend
  React.useEffect(() => {
    if (!activeTenant?.id) {
      setLoadingOrg(false);
      return;
    }

    let active = true;
    setLoadingOrg(true);
    setLoadError(null);

    apiClient
      .get('/tenants/current')
      .then((res) => {
        if (!active) return;
        const data: OrgDetails | undefined = res.data?.data;
        if (data) {
          setOrgDetails(data);
          setOrgName(data.name || '');
          if (data.settings && typeof data.settings === 'object') {
            if (typeof data.settings.geminiApiKey === 'string') {
              setGeminiApiKey(data.settings.geminiApiKey);
            }
            if (data.settings.temperature !== undefined) {
              setTemperature(String(data.settings.temperature));
            }
          }
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setLoadError(
          err?.response?.data?.detail || 'Could not load organization settings from the server.'
        );
      })
      .finally(() => {
        if (active) setLoadingOrg(false);
      });

    return () => {
      active = false;
    };
  }, [activeTenant?.id]);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOrg || !orgName.trim()) return;

    setSavingOrg(true);
    try {
      const res = await apiClient.patch('/tenants/current', { name: orgName.trim() });
      const updated = res.data?.data;
      if (updated) {
        setOrgDetails((prev) => ({ ...(prev || updated), ...updated }));
        if (activeTenant) {
          useAuthStore.getState().setActiveTenant({
            ...activeTenant,
            name: updated.name
          });
        }
      }
      toast('Settings saved', 'Organization profile updated.', 'success');
    } catch (err: any) {
      toast(
        'Save failed',
        err?.response?.data?.detail || 'Failed to update organization settings.',
        'error'
      );
    } finally {
      setSavingOrg(false);
    }
  };

  const handleSaveAiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOrg) return;

    setSavingAi(true);
    try {
      const existingSettings = orgDetails?.settings || {};
      const nextSettings = {
        ...existingSettings,
        ...(geminiApiKey.trim() ? { geminiApiKey: geminiApiKey.trim() } : {}),
        temperature: Number(temperature)
      };

      const res = await apiClient.patch('/tenants/current/settings', {
        settings: nextSettings
      });
      const updated = res.data?.data;
      if (updated) {
        setOrgDetails((prev) => ({ ...(prev || updated), ...updated }));
      }
      toast('AI settings saved', 'Gemini configuration updated for this organization.', 'success');
    } catch (err: any) {
      toast(
        'Save failed',
        err?.response?.data?.detail || 'Failed to update AI settings.',
        'error'
      );
    } finally {
      setSavingAi(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="pb-4 border-b border-border/80">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Organization Settings</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Manage your organization profile, plan, security, AI config, and theme.
        </p>
      </div>

      {/* Role notice for non-admin employees */}
      {!canManageOrg && activeTab !== 'appearance' && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-accent/30 text-xs text-muted-foreground">
          <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-foreground">Read-only access.</span> Your role is{' '}
            <span className="font-mono text-foreground">{role || 'MEMBER'}</span>. Only an{' '}
            <strong className="text-foreground">Owner</strong> or{' '}
            <strong className="text-foreground">Admin</strong> can update organization settings.
          </div>
        </div>
      )}

      {loadError && activeTab !== 'appearance' && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl border border-destructive/30 bg-destructive/10 text-xs text-destructive">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Tabs */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab: General */}
      {activeTab === 'general' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Organization Profile</CardTitle>
            <CardDescription className="text-xs">Update organization name and view tenant slug.</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingOrg ? (
              <div className="py-6 text-xs text-muted-foreground">Loading organization...</div>
            ) : (
              <form onSubmit={handleSaveOrg} className="space-y-4">
                <Input
                  label="Organization Display Name"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  disabled={!canManageOrg}
                  placeholder="Enter organization name"
                  required
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground/80">Organization Slug</label>
                  <input
                    type="text"
                    disabled
                    value={orgDetails?.slug || activeTenant?.slug || '—'}
                    className="w-full h-9 rounded-md border border-input bg-muted/40 px-3 text-xs text-muted-foreground font-mono"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Unique identifier used for tenant isolation and routing.
                  </p>
                </div>

                {canManageOrg && (
                  <div className="flex justify-end pt-3 border-t border-border/70">
                    <Button type="submit" size="sm" isLoading={savingOrg} disabled={!orgName.trim()}>
                      <Save className="w-3.5 h-3.5 mr-1" /> Save Changes
                    </Button>
                  </div>
                )}
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab: Billing */}
      {activeTab === 'billing' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Subscription & Usage</CardTitle>
              <CardDescription className="text-xs">Current plan and organization totals.</CardDescription>
            </div>
            <Badge variant="outline" className="font-mono">
              {orgDetails?.plan || 'STARTER'}
            </Badge>
          </CardHeader>
          <CardContent className="text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-accent/15">
              <div className="p-3.5">
                <span className="text-muted-foreground">Members</span>
                <div className="font-semibold text-base text-foreground mt-0.5">
                  {orgDetails?._count?.memberships ?? '—'}
                </div>
              </div>
              <div className="p-3.5">
                <span className="text-muted-foreground">Workspaces</span>
                <div className="font-semibold text-base text-foreground mt-0.5">
                  {orgDetails?._count?.workspaces ?? '—'}
                </div>
              </div>
              <div className="p-3.5">
                <span className="text-muted-foreground">Projects</span>
                <div className="font-semibold text-base text-foreground mt-0.5">
                  {orgDetails?._count?.projects ?? '—'}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab: Security */}
      {activeTab === 'security' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Authentication & Isolation</CardTitle>
            <CardDescription className="text-xs">Security policies active for this workspace.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/70 text-xs">
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5">
                <div>
                  <div className="font-medium text-foreground">Argon2id password hashing</div>
                  <div className="text-[11px] text-muted-foreground">Memory-hard hashing for all user accounts</div>
                </div>
                <Badge variant="success">Active</Badge>
              </div>
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5">
                <div>
                  <div className="font-medium text-foreground">JWT access & refresh rotation</div>
                  <div className="text-[11px] text-muted-foreground">15m access tokens with replay detection</div>
                </div>
                <Badge variant="success">Active</Badge>
              </div>
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5">
                <div>
                  <div className="font-medium text-foreground">Tenant membership verification</div>
                  <div className="text-[11px] text-muted-foreground">Every request validates X-Tenant-ID against RBAC role</div>
                </div>
                <Badge variant="success">Enforced</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tab: AI Keys */}
      {activeTab === 'ai' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gemini AI Configuration</CardTitle>
            <CardDescription className="text-xs">
              Organization-level API key override and default temperature.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveAiSettings} className="space-y-4">
              <Input
                label="Gemini API Key (optional override)"
                type="password"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                disabled={!canManageOrg}
                placeholder="Leave blank to use server GEMINI_API_KEY"
                hint="Stored in organization settings for Gemini 2.5 Flash & Pro."
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground/80">
                  Default Temperature ({temperature})
                </label>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  disabled={!canManageOrg}
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
                <p className="text-[11px] text-muted-foreground">
                  Lower values (0.1 – 0.3) keep tool calling and JSON plans deterministic.
                </p>
              </div>

              {canManageOrg && (
                <div className="flex justify-end pt-3 border-t border-border/70">
                  <Button type="submit" size="sm" isLoading={savingAi}>
                    <Save className="w-3.5 h-3.5 mr-1" /> Save AI Settings
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* Tab: Appearance */}
      {activeTab === 'appearance' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Appearance</CardTitle>
              <CardDescription className="text-xs">Choose a dark palette for your workspace.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {THEMES.map((item) => {
                  const isSelected = theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTheme(item.id);
                        toast('Theme changed', `Switched to ${item.name}.`, 'info');
                      }}
                      className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-all active:scale-[0.98] cursor-pointer ${
                        isSelected
                          ? 'border-primary ring-1 ring-primary/40 bg-primary/5'
                          : 'border-border bg-card hover:bg-accent/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-10 w-14 rounded-lg border border-white/10 p-1.5 flex items-end gap-1 shrink-0"
                          style={{ backgroundColor: item.swatches[0] }}
                        >
                          <span
                            className="h-3 flex-1 rounded-sm"
                            style={{ backgroundColor: item.swatches[1] }}
                          />
                          <span
                            className="h-3 w-3 rounded-sm shrink-0"
                            style={{ backgroundColor: item.swatches[2] }}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-foreground">{item.name}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                            {item.description}
                          </div>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Mobile & Desktop App</CardTitle>
                <CardDescription className="text-xs">
                  Install AI WORK OS as a standalone app for faster launch and full-screen access.
                </CardDescription>
              </div>
              <InstallAppButton variant="primary" size="sm" label="Download App" className="shrink-0" />
            </CardHeader>
          </Card>
        </div>
      )}
    </div>
  );
}
