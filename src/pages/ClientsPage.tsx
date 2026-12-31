import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  UserPlus,
  Users,
  ExternalLink,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
  Archive,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  IndianRupee,
} from 'lucide-react';
import { TableSkeleton } from '../components/ui/Skeleton';
import { useDataStore } from '../store/dataStore';
import { formatINR } from '../lib/money';
import { currentMonthKey } from '../lib/dates';
import {
  buildClientListRows,
  CLIENT_PAYMENT_STATUS_META,
  filterAndSortClientRows,
  paginateItems,
  type ClientPaymentStatus,
  type ClientSortField,
  type SortDirection,
} from '../lib/clientRules';
import type { AccountStatus, Client, ClientPackage } from '../types/domain';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { AddClientModal } from '../components/modals/AddClientModal';
import { EditClientModal } from '../components/modals/EditClientModal';
import { useToast } from '../components/ui/Toast';

export function ClientsPage() {
  const { state, clientsLoading, clientsError, refreshClients, setClientAccountStatus } = useDataStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus | 'inactive'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | ClientPaymentStatus>('all');
  const [sortField, setSortField] = useState<ClientSortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setAddOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [editing, setEditing] = useState<{ client: Client; pkg?: ClientPackage } | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ client: Client; nextStatus: AccountStatus } | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);

  const monthKey = currentMonthKey();

  const allRows = useMemo(() => buildClientListRows(state, monthKey), [state, monthKey]);
  const filteredRows = useMemo(
    () =>
      filterAndSortClientRows(allRows, {
        search,
        statusFilter,
        paymentFilter,
        sortField,
        sortDir,
      }),
    [allRows, search, statusFilter, paymentFilter, sortField, sortDir],
  );
  const paged = useMemo(() => paginateItems(filteredRows, page, pageSize), [filteredRows, page, pageSize]);

  const activeCount = state.clients.filter((c) => c.accountStatus === 'active').length;
  const inactiveCount = state.clients.filter((c) => c.accountStatus === 'paused').length;
  const archivedCount = state.clients.filter((c) => c.accountStatus === 'archived').length;
  const activeRetainerPaise = allRows
    .filter((r) => r.client.accountStatus === 'active')
    .reduce((sum, r) => sum + r.monthlyBillingPaise, 0);

  const toggleSort = (field: ClientSortField) => {
    setPage(1);
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'billing' || field === 'videos' || field === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (field: ClientSortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
    );
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;
    setStatusBusy(true);
    try {
      await setClientAccountStatus(statusTarget.client.id, statusTarget.nextStatus);
      pushToast(
        statusTarget.nextStatus === 'archived'
          ? `Archived "${statusTarget.client.channelName}". Historical data preserved.`
          : `Activated "${statusTarget.client.channelName}".`,
      );
      setStatusTarget(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
            Creator Roster
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Creator accounts, packages &amp; billing status.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Client
        </Button>
      </div>

      {/* Firestore error alert */}
      {clientsError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-4 py-3 text-[13px] text-[var(--status-danger-text)]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {clientsError}
          </span>
          <Button variant="secondary" size="sm" onClick={() => void refreshClients()}>
            Retry
          </Button>
        </div>
      )}

      {/* Compact Summary Strip */}
      <div className="card-surface grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
        <div className="px-4 py-3.5 border-[var(--border-default)]">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-success-dot)]" aria-hidden="true" />
            <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Active Clients</p>
          </div>
          <p className="mt-1 text-[21px] font-semibold tabular-nums text-[var(--text-primary)]">{activeCount}</p>
        </div>
        <div className="px-4 py-3.5 border-l border-[var(--border-default)]">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-warning-dot)]" aria-hidden="true" />
            <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Inactive / Paused</p>
          </div>
          <p className="mt-1 text-[21px] font-semibold tabular-nums text-[var(--text-primary)]">{inactiveCount}</p>
        </div>
        <div className="px-4 py-3.5 border-t lg:border-t-0 lg:border-l border-[var(--border-default)]">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-neutral-dot)]" aria-hidden="true" />
            <p className="text-[11.5px] font-medium text-[var(--text-muted)]">Archived</p>
          </div>
          <p className="mt-1 text-[21px] font-semibold tabular-nums text-[var(--text-primary)]">{archivedCount}</p>
        </div>
        <div className="px-4 py-3.5 border-t border-l lg:border-t-0 border-[var(--border-default)] bg-[var(--bg-warm-tint)]/75 flex items-start justify-between gap-2">
          <div>
            <p className="text-[11.5px] font-medium text-[var(--accent-soft-text)]">Active Monthly Retainer</p>
            <p className="mt-1 text-[21px] font-semibold tabular-nums text-[var(--text-primary)]">
              {formatINR(activeRetainerPaise, { compact: true })}
            </p>
          </div>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="card-surface p-3.5 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search clients by name, email, or YouTube channel"
            placeholder="Search by client name, email, or YouTube channel..."
            className="h-9 w-full rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-canvas)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setPage(1);
            }}
            className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive (Paused / Archived)</option>
            <option value="paused">Paused Only</option>
            <option value="archived">Archived Only</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value as typeof paymentFilter);
              setPage(1);
            }}
            className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          >
            <option value="all">All Payments</option>
            <option value="paid">Paid</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="pending">Pending</option>
            <option value="overdue">Overdue</option>
            <option value="no_invoices">No Invoices</option>
          </select>

          {(search || statusFilter !== 'all' || paymentFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setPaymentFilter('all');
                setPage(1);
              }}
              className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline px-1.5"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Loading / Empty / Table */}
      {clientsLoading ? (
        <TableSkeleton rows={6} />
      ) : paged.totalItems === 0 ? (
        <EmptyState
          icon={Users}
          title={state.clients.length === 0 ? 'No clients yet' : 'No matching clients'}
          description={
            state.clients.length === 0
              ? 'Add your first YouTube creator client with configurable per-video and channel management rates.'
              : 'Try clearing your search or status filters to see more results.'
          }
          actionLabel={state.clients.length === 0 ? 'Add Client' : 'Reset Filters'}
          onAction={
            state.clients.length === 0
              ? () => setAddOpen(true)
              : () => {
                  setSearch('');
                  setStatusFilter('all');
                  setPaymentFilter('all');
                  setPage(1);
                }
          }
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/65 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  <th
                    className="px-5 py-3"
                    aria-sort={sortField === 'channel' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort('channel')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Client / Channel
                      {renderSortIcon('channel')}
                    </button>
                  </th>
                  <th className="px-3 py-3 hidden lg:table-cell">Contact</th>
                  <th className="px-3 py-3">Monthly Package</th>
                  <th
                    className="px-3 py-3 text-right hidden sm:table-cell"
                    aria-sort={sortField === 'videos' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort('videos')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Target
                      {renderSortIcon('videos')}
                    </button>
                  </th>
                  <th
                    className="px-3 py-3 text-right"
                    aria-sort={sortField === 'billing' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort('billing')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Monthly Billing
                      {renderSortIcon('billing')}
                    </button>
                  </th>
                  <th className="px-3 py-3 hidden md:table-cell">Payment</th>
                  <th
                    className="px-3 py-3"
                    aria-sort={sortField === 'status' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Status
                      {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                {paged.items.map((row) => {
                  const { client, activePackage, monthlyBillingPaise, videosCompletedThisMonth, paymentStatus } = row;
                  const payMeta = CLIENT_PAYMENT_STATUS_META[paymentStatus];
                  const target = activePackage?.monthlyVideoTarget ?? 0;

                  return (
                    <tr
                      key={client.id}
                      onClick={() => navigate(`/clients/${client.id}`)}
                      className="hover:bg-[var(--bg-warm-tint)]/45 cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--accent-primary)]/20 bg-[var(--accent-soft)] text-[12px] font-semibold text-[var(--accent-soft-text)]">
                            {client.channelName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                              <span className="truncate">{client.channelName}</span>
                              {client.youtubeChannelUrl && (
                                <a
                                  href={client.youtubeChannelUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  aria-label={`Open ${client.channelName} YouTube channel`}
                                  className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] shrink-0"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              )}
                            </p>
                            <p className="text-[12px] text-[var(--text-muted)] truncate">{client.name}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 hidden lg:table-cell">
                        <p className="text-[var(--text-secondary)] truncate max-w-[190px]">{client.email}</p>
                        <p className="text-[12px] text-[var(--text-muted)] tabular-nums">{client.phone}</p>
                      </td>

                      <td className="px-3 py-3.5 text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                        {activePackage ? (
                          <div>
                            <p className="text-[var(--text-primary)] font-medium">
                              {formatINR(activePackage.editingRatePaise, { compact: true })}/vid
                            </p>
                            <p className="text-[11.5px] text-[var(--text-muted)]">
                              + {formatINR(activePackage.channelManagementFeePaise, { compact: true })} mgmt
                            </p>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap hidden sm:table-cell">
                        <span className="font-medium text-[var(--text-primary)]">{videosCompletedThisMonth}</span>
                        <span className="text-[var(--text-muted)]"> / {target || '—'}</span>
                      </td>

                      <td className="px-3 py-3.5 text-right tabular-nums font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {formatINR(monthlyBillingPaise, { compact: true })}
                      </td>

                      <td className="px-3 py-3.5 hidden md:table-cell">
                        <Badge tone={payMeta.tone}>{payMeta.label}</Badge>
                      </td>

                      <td className="px-3 py-3.5">
                        <Badge
                          tone={
                            client.accountStatus === 'active'
                              ? 'success'
                              : client.accountStatus === 'paused'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {client.accountStatus === 'active'
                            ? 'Active'
                            : client.accountStatus === 'paused'
                              ? 'Inactive'
                              : 'Archived'}
                        </Badge>
                      </td>

                      <td
                        className="px-5 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${client.channelName}`}
                            title="Edit client"
                            onClick={() => setEditing({ client, pkg: activePackage })}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          {client.accountStatus === 'archived' ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Reactivate ${client.channelName}`}
                              title="Reactivate client"
                              onClick={() => setStatusTarget({ client, nextStatus: 'active' })}
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Archive ${client.channelName}`}
                              title="Archive client"
                              onClick={() => setStatusTarget({ client, nextStatus: 'archived' })}
                            >
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] bg-[var(--bg-subtle)]/35 px-5 py-3 text-[12.5px] text-[var(--text-muted)]">
            <div className="flex items-center gap-3">
              <span className="tabular-nums">
                Showing <strong className="font-medium text-[var(--text-primary)]">{paged.startNumber}</strong>–
                <strong className="font-medium text-[var(--text-primary)]">{paged.endNumber}</strong> of{' '}
                <strong className="font-medium text-[var(--text-primary)]">{paged.totalItems}</strong> clients
              </span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 text-[12px] text-[var(--text-secondary)]"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={paged.currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </Button>
              <span className="px-2 tabular-nums text-[var(--text-primary)] font-medium">
                {paged.currentPage} / {paged.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={paged.currentPage >= paged.totalPages}
                onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <AddClientModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(id) => navigate(`/clients/${id}`)}
      />

      <EditClientModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        client={editing?.client ?? null}
        activePackage={editing?.pkg}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => void confirmStatusChange()}
        loading={statusBusy}
        variant={statusTarget?.nextStatus === 'archived' ? 'danger' : 'primary'}
        title={
          statusTarget?.nextStatus === 'archived'
            ? `Archive "${statusTarget.client.channelName}"?`
            : `Reactivate "${statusTarget?.client.channelName}"?`
        }
        description={
          statusTarget?.nextStatus === 'archived'
            ? 'Archived clients are marked inactive and excluded from active monthly retainers.'
            : 'This client will return to active status and appear in active monthly billing.'
        }
        confirmLabel={statusTarget?.nextStatus === 'archived' ? 'Archive Client' : 'Reactivate Client'}
      />
    </div>
  );
}
