import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Users,
  Film,
  FileText,
  LayoutDashboard,
  CalendarDays,
  CreditCard,
  Sun,
  Moon,
  CornerDownLeft,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useDataStore } from '../../store/dataStore';
import { useTheme } from '../../store/themeStore';
import { formatINR } from '../../lib/money';
import { VIDEO_STATUS_META } from '../../types/domain';
import { cn } from '../../lib/cn';

interface CommandItem {
  id: string;
  section: string;
  label: string;
  sublabel?: string;
  rightText?: string;
  icon: typeof Users;
  action: () => void;
}

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useDataStore();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const go = (path: string) => () => {
      navigate(path);
      onClose();
    };

    if (!q) {
      const quickActions: CommandItem[] = [
        { id: 'nav-dash', section: 'Quick Navigation', label: 'Dashboard', sublabel: 'Studio overview & KPIs', icon: LayoutDashboard, action: go('/admin/dashboard') },
        { id: 'nav-clients', section: 'Quick Navigation', label: 'Clients', sublabel: `${state.clients.length} accounts`, icon: Users, action: go('/clients') },
        { id: 'nav-videos', section: 'Quick Navigation', label: 'Video Management', sublabel: `${state.videos.length} videos in pipeline`, icon: Film, action: go('/videos') },
        { id: 'nav-cal', section: 'Quick Navigation', label: 'Content Calendar', sublabel: 'Schedules & deadlines', icon: CalendarDays, action: go('/calendar') },
        { id: 'nav-inv', section: 'Quick Navigation', label: 'Invoices', sublabel: `${state.invoices.length} invoices`, icon: FileText, action: go('/invoices') },
        { id: 'nav-pay', section: 'Quick Navigation', label: 'Payments', sublabel: 'Ledger & WhatsApp reminders', icon: CreditCard, action: go('/payments') },
        {
          id: 'act-theme',
          section: 'Preferences',
          label: theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme',
          sublabel: 'Instant appearance toggle',
          icon: theme === 'light' ? Moon : Sun,
          action: () => {
            toggleTheme();
            onClose();
          },
        },
      ];
      return quickActions;
    }

    const list: CommandItem[] = [];
    state.clients
      .filter((c) => c.name.toLowerCase().includes(q) || c.channelName.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((c) => {
        list.push({
          id: `c-${c.id}`,
          section: 'Clients',
          label: c.channelName,
          sublabel: c.name,
          icon: Users,
          action: go(`/clients/${c.id}`),
        });
      });

    state.videos
      .filter((v) => v.title.toLowerCase().includes(q) || v.assignedEditor.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((v) => {
        list.push({
          id: `v-${v.id}`,
          section: 'Videos',
          label: v.title,
          sublabel: v.assignedEditor ? `Editor: ${v.assignedEditor}` : undefined,
          rightText: VIDEO_STATUS_META[v.status].shortLabel,
          icon: Film,
          action: go(`/videos/${v.id}`),
        });
      });

    state.invoices
      .filter((i) => i.invoiceNumber.toLowerCase().includes(q) || i.status.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((i) => {
        list.push({
          id: `i-${i.id}`,
          section: 'Invoices',
          label: i.invoiceNumber,
          rightText: formatINR(i.grandTotalPaise, { compact: true }),
          icon: FileText,
          action: go(`/invoices/${i.id}`),
        });
      });

    return list;
  }, [query, state, theme, toggleTheme, navigate, onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      const target = items[activeIndex];
      if (target) {
        e.preventDefault();
        target.action();
      }
    }
  };

  // Group items by section while preserving global index
  const grouped = useMemo(() => {
    const map = new Map<string, Array<{ item: CommandItem; index: number }>>();
    items.forEach((item, index) => {
      const arr = map.get(item.section) ?? [];
      arr.push({ item, index });
      map.set(item.section, arr);
    });
    return Array.from(map.entries());
  }, [items]);

  return (
    <Modal open={open} onClose={onClose} title="Quick Search & Commands" description="Jump to clients, videos, invoices, or studio pages.">
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search clients, videos, invoices, or type to filter..."
            aria-label="Search clients, videos, and invoices"
            className="h-10 w-full rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-canvas)] pl-9 pr-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
          />
        </div>

        <div className="space-y-3 max-h-[50dvh] overflow-y-auto pr-0.5">
          {grouped.map(([section, entries]) => (
            <div key={section}>
              <p className="mb-1.5 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {section}
              </p>
              <div className="space-y-0.5">
                {entries.map(({ item, index }) => {
                  const Icon = item.icon;
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={item.action}
                      className={cn(
                        'flex w-full items-center justify-between gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-[13px] transition-colors',
                        isActive
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]',
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium">{item.label}</span>
                        {item.sublabel && (
                          <span className="truncate text-[12px] text-[var(--text-muted)]">
                            · {item.sublabel}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {item.rightText && (
                          <span className="text-[11.5px] font-medium tabular-nums text-[var(--text-muted)]">
                            {item.rightText}
                          </span>
                        )}
                        {isActive && (
                          <CornerDownLeft className="h-3.5 w-3.5 text-[var(--accent-primary)] opacity-80" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {items.length === 0 && (
            <p className="py-8 text-center text-[13px] text-[var(--text-muted)]">
              No matching records found for &ldquo;{query}&rdquo;.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-2.5 text-[11px] text-[var(--text-muted)]">
          <span>Use ↑↓ arrows to navigate, Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </Modal>
  );
}
