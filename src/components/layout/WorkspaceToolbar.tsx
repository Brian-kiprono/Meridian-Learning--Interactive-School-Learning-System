import { Bell, Check, Moon, Sun, Type, ZapOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type { NotificationItem } from '../../types/domain';

export function WorkspaceToolbar() {
  const { profile, isLocalSandbox } = useAuth();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const setReducedMotion = useAppStore((s) => s.setReducedMotion);
  const fontScale = useAppStore((s) => s.fontScale);
  const setFontScale = useAppStore((s) => s.setFontScale);
  const dataMode = useAppStore((s) => s.dataMode);
  const navigate = useAppStore((s) => s.navigate);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (!profile) {
      setNotifications([]);
      return;
    }
    let cancelled = false;
    const provider = getDataProvider(dataMode);
    provider
      .listNotifications(profile.uid)
      .then((items) => {
        if (!cancelled) setNotifications(items);
      })
      .catch(() => {
        // Non-blocking notification fetch
      });
    return () => {
      cancelled = true;
    };
  }, [profile, dataMode]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkRead = async (id: string) => {
    if (!profile) return;
    const provider = getDataProvider(dataMode);
    await provider.markNotificationRead(profile.uid, id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  return (
    <div className="bg-slate-100/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {isLocalSandbox
              ? 'Local Development Sandbox (Browser Persistence)'
              : profile
              ? 'Cloud Session Active (Firestore)'
              : 'Public Curriculum Preview'}
          </span>
          {profile && (
            <>
              <span aria-hidden="true">·</span>
              <span className="capitalize">Role: {profile.role}</span>
            </>
          )}
          {isLocalSandbox && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => navigate('account')}
                className="text-sky-700 dark:text-sky-400 hover:underline font-medium"
              >
                Switch role or sign in to Cloud
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFontScale(fontScale === 'normal' ? 'large' : 'normal')}
            aria-pressed={fontScale === 'large'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            title="Toggle larger readable typography"
          >
            <Type className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{fontScale === 'large' ? 'Text: Large' : 'Text: Standard'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReducedMotion(!reducedMotion)}
            aria-pressed={reducedMotion}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            title="Toggle reduced motion"
          >
            <ZapOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{reducedMotion ? 'Motion: Reduced' : 'Motion: Standard'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>

          {profile && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-expanded={notifOpen}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap tabular-nums"
              >
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Alerts ({unreadCount})</span>
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                      No notifications yet. Assignment deadlines and teacher feedback will appear here.
                    </p>
                  ) : (
                    <ul className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.map((item) => (
                        <li
                          key={item.id}
                          className={`p-2.5 rounded-lg border ${
                            item.read
                              ? 'border-slate-100 dark:border-slate-800/60 opacity-75'
                              : 'border-sky-200 dark:border-sky-900/50 bg-sky-50/40 dark:bg-sky-950/20'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {item.title}
                            </p>
                            {!item.read && (
                              <button
                                type="button"
                                onClick={() => handleMarkRead(item.id)}
                                className="text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-0.5 shrink-0"
                                title="Mark as read"
                              >
                                <Check className="w-3 h-3" /> Read
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                            {item.message}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
