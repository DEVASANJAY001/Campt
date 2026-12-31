import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Film,
  Plus,
  Search,
  LayoutGrid,
  List,
  Eye,
  Pencil,
  Archive,
  RotateCcw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  GripVertical,
} from 'lucide-react';
import { useDataStore } from '../store/dataStore';
import { selectClientMap } from '../store/selectors';
import { formatShortDateIN, getDeadlineBadge } from '../lib/dates';
import { paginateItems } from '../lib/clientRules';
import {
  computeVideoStats,
  DEFAULT_EDITORS,
  filterAndSortVideos,
  resolveBillableEligibility,
} from '../lib/videoRules';
import {
  BILLABLE_ELIGIBILITY_META,
  VIDEO_STATUS_META,
  type BillableEligibility,
  type Video,
  type VideoStatus,
} from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { AddVideoModal } from '../components/modals/AddVideoModal';
import { EditVideoModal } from '../components/modals/EditVideoModal';
import { EligibilityDialog } from '../components/modals/EligibilityDialog';
import { useToast } from '../components/ui/Toast';

const ORDERED_STATUSES = (Object.keys(VIDEO_STATUS_META) as VideoStatus[]).sort(
  (a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order,
);

export function VideosPage() {
  const { state, updateVideoStatus, archiveVideo, restoreVideo } = useDataStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [clientIdFilter, setClientIdFilter] = useState('all');
  const [editorFilter, setEditorFilter] = useState('all');
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | BillableEligibility>('all');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sortField, setSortField] = useState<'deadline' | 'receivedDate' | 'title'>('deadline');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<VideoStatus | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [eligibilityVideo, setEligibilityVideo] = useState<Video | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Video | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const statusFilter = (searchParams.get('status') || 'all') as 'all' | VideoStatus;
  const clientMap = selectClientMap(state);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setAddOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const setStatusFilter = (next: string) => {
    if (next === 'all') searchParams.delete('status');
    else searchParams.set('status', next);
    setSearchParams(searchParams, { replace: true });
    setPage(1);
  };

  const editorOptions = useMemo(
    () =>
      Array.from(
        new Set([...DEFAULT_EDITORS, ...state.videos.map((v) => v.assignedEditor).filter(Boolean)]),
      ),
    [state.videos],
  );

  const stats = useMemo(() => computeVideoStats(state.videos), [state.videos]);

  const filteredVideos = useMemo(
    () =>
      filterAndSortVideos(state.videos, {
        search,
        clientId: clientIdFilter,
        editor: editorFilter,
        status: statusFilter,
        eligibility: eligibilityFilter,
        includeArchived,
        sortField,
        sortDir,
      }),
    [state.videos, search, clientIdFilter, editorFilter, statusFilter, eligibilityFilter, includeArchived, sortField, sortDir],
  );

  const paged = useMemo(() => paginateItems(filteredVideos, page, pageSize), [filteredVideos, page, pageSize]);

  const moveVideo = async (videoId: string, nextStatus: VideoStatus) => {
    const vid = state.videos.find((v) => v.id === videoId);
    if (!vid || vid.status === nextStatus) return;
    try {
      await updateVideoStatus(videoId, nextStatus);
      pushToast(`Moved "${vid.title}" to ${VIDEO_STATUS_META[nextStatus].label}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Status update failed and was reverted.', 'error');
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, videoId: string) => {
    setDraggingId(videoId);
    e.dataTransfer.setData('text/plain', videoId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: DragEvent<HTMLElement>, targetStatus: VideoStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDragOverStatus(null);
    if (id) void moveVideo(id, targetStatus);
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    setArchiveBusy(true);
    try {
      if (archiveTarget.archivedAt) {
        await restoreVideo(archiveTarget.id);
        pushToast(`Restored "${archiveTarget.title}" to active queue.`);
      } else {
        await archiveVideo(archiveTarget.id, 'Archived from Video Management.');
        pushToast(`Archived "${archiveTarget.title}". Audit history preserved.`);
      }
      setArchiveTarget(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Operation failed.', 'error');
    } finally {
      setArchiveBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
            Production Board
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Kanban &amp; list production pipeline.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Switch video view"
            className="inline-flex rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/75 p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              aria-pressed={viewMode === 'kanban'}
              className={`inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 ${
                viewMode === 'kanban'
                  ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 ${
                viewMode === 'table'
                  ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              Table
            </button>
          </div>
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Video
          </Button>
        </div>
      </div>

      {/* Live Video Statistics Strip */}
      <div className="card-surface grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 overflow-hidden">
        {[
          { label: 'Total Videos', value: stats.total, key: 'all', dot: 'var(--accent-primary)' },
          { label: 'Editing', value: stats.editing, key: 'editing', dot: 'var(--status-info-dot)' },
          { label: 'Awaiting Approval', value: stats.awaitingApproval, key: 'awaiting_approval', dot: 'var(--status-warning-dot)' },
          { label: 'Revision Requested', value: stats.revisionRequested, key: 'revision_requested', dot: 'var(--status-danger-dot)' },
          { label: 'Approved', value: stats.approved, key: 'approved', dot: 'var(--accent-secondary)' },
          { label: 'Published', value: stats.published, key: 'published', dot: 'var(--status-success-dot)' },
        ].map((item, idx) => {
          const isSelected = statusFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`px-4 py-3.5 text-left transition-all duration-150 hover:bg-[var(--bg-warm-tint)]/75 border-[var(--border-default)] ${
                idx % 2 !== 0 ? 'border-l sm:border-l-0' : ''
              } ${idx >= 2 ? 'border-t sm:border-t-0' : ''} ${
                idx % 3 !== 0 ? 'sm:border-l lg:border-l-0' : ''
              } ${idx >= 3 ? 'sm:border-t lg:border-t-0' : ''} ${
                idx > 0 ? 'lg:border-l' : ''
              } ${
                isSelected
                  ? 'bg-[var(--bg-warm-tint)] shadow-[inset_0_-2px_0_0_var(--accent-primary)]'
                  : ''
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.dot }}
                  aria-hidden="true"
                />
                <p className="text-[11.5px] font-medium text-[var(--text-muted)] truncate">{item.label}</p>
              </div>
              <p className="mt-1 text-[21px] font-semibold tabular-nums text-[var(--text-primary)]">
                {item.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Search & Filters */}
      <div className="card-surface p-3.5 flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search videos by title"
              placeholder="Search by video title, ID, or editor..."
              className="h-9 w-full rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-canvas)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by client"
              value={clientIdFilter}
              onChange={(e) => {
                setClientIdFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Clients</option>
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.channelName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by editor"
              value={editorFilter}
              onChange={(e) => {
                setEditorFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Editors</option>
              {editorOptions.map((ed) => (
                <option key={ed} value={ed}>
                  {ed}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Statuses</option>
              {ORDERED_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {VIDEO_STATUS_META[st].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by billable eligibility"
              value={eligibilityFilter}
              onChange={(e) => {
                setEligibilityFilter(e.target.value as 'all' | BillableEligibility);
                setPage(1);
              }}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Billing</option>
              <option value="not_reviewed">Not Reviewed</option>
              <option value="billable">Billable</option>
              <option value="non_billable">Non-Billable</option>
              <option value="on_hold">On Hold</option>
            </select>

            <select
              aria-label="Sort videos"
              value={`${sortField}:${sortDir}`}
              onChange={(e) => {
                const [f, d] = e.target.value.split(':') as ['deadline' | 'receivedDate' | 'title', 'asc' | 'desc'];
                setSortField(f);
                setSortDir(d);
              }}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="deadline:asc">Deadline (Soonest)</option>
              <option value="deadline:desc">Deadline (Latest)</option>
              <option value="receivedDate:desc">Received (Newest)</option>
              <option value="receivedDate:asc">Received (Oldest)</option>
              <option value="title:asc">Title (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex w-fit items-center gap-2 text-[12px] text-[var(--text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setIncludeArchived(e.target.checked);
                setPage(1);
              }}
              className="h-3.5 w-3.5 rounded accent-[var(--accent-primary)]"
            />
            Show archived videos
          </label>

          {(search || clientIdFilter !== 'all' || editorFilter !== 'all' || statusFilter !== 'all' || eligibilityFilter !== 'all' || includeArchived) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setClientIdFilter('all');
                setEditorFilter('all');
                setStatusFilter('all');
                setEligibilityFilter('all');
                setIncludeArchived(false);
                setPage(1);
              }}
              className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {filteredVideos.length === 0 && viewMode === 'table' ? (
        <EmptyState
          icon={Film}
          title="No videos match your filters"
          description="Add a new video or adjust your search and filter selections."
          actionLabel="Add Video"
          onAction={() => setAddOpen(true)}
        />
      ) : viewMode === 'kanban' ? (
        <div className="overflow-x-auto pb-3">
          <div className="grid grid-flow-col auto-cols-[268px] gap-3.5 min-w-max">
            {ORDERED_STATUSES.map((status) => {
              const colVideos = filteredVideos.filter((v) => v.status === status);
              const meta = VIDEO_STATUS_META[status];
              const isDropTarget = dragOverStatus === status;

              return (
                <section
                  key={status}
                  aria-label={`${meta.label} column`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverStatus !== status) setDragOverStatus(status);
                  }}
                  onDragLeave={() => {
                    if (dragOverStatus === status) setDragOverStatus(null);
                  }}
                  onDrop={(e) => handleDrop(e, status)}
                  className={`flex flex-col rounded-[10px] border p-2.5 min-h-[340px] transition-colors ${
                    isDropTarget
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]/50 ring-2 ring-[var(--accent-primary)]/25'
                      : 'border-[var(--border-default)] bg-[var(--bg-subtle)]/55'
                  }`}
                >
                  <header className="flex items-center justify-between gap-2 px-1 pb-2.5 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <span className="text-[12px] font-semibold tabular-nums text-[var(--text-muted)]">
                      {colVideos.length}
                    </span>
                  </header>

                  <div className="flex flex-col gap-2.5 flex-1">
                    {colVideos.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-[8px] border border-dashed border-[var(--border-default)] px-3 py-6 text-center text-[12px] text-[var(--text-muted)]">
                        {isDropTarget ? 'Drop to move here' : 'No videos'}
                      </div>
                    ) : (
                      colVideos.map((video) => {
                        const client = clientMap.get(video.clientId);
                        const elig = resolveBillableEligibility(video);
                        const eligMeta = BILLABLE_ELIGIBILITY_META[elig];
                        const dl = getDeadlineBadge(video.deadline);
                        const revFull = video.revisionCount >= video.maxRevisions;

                        return (
                          <div
                            key={video.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, video.id)}
                            onDragEnd={() => {
                              setDraggingId(null);
                              setDragOverStatus(null);
                            }}
                            onClick={() => navigate(`/videos/${video.id}`)}
                            className={`card-surface card-interactive p-3 space-y-2.5 cursor-pointer ${
                              draggingId === video.id ? 'opacity-45 scale-[0.98] ring-2 ring-[var(--accent-primary)]' : ''
                            }`}
                          >
                            <div className="flex items-start gap-1.5">
                              <GripVertical
                                className="h-4 w-4 mt-0.5 shrink-0 text-[var(--text-muted)]/60"
                                aria-hidden="true"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
                                  {video.title}
                                </p>
                                <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)] truncate">
                                  {client?.channelName ?? 'Unknown client'}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11.5px]">
                              <span className="text-[var(--text-secondary)]">
                                Editor: <strong className="font-medium">{video.assignedEditor}</strong>
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 tabular-nums font-medium ${
                                  dl.isOverdue
                                    ? 'text-[var(--status-danger-text)]'
                                    : dl.isSoon
                                      ? 'text-[var(--status-warning-text)]'
                                      : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {dl.isOverdue && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                                {dl.label}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-1.5 border-t border-[var(--border-default)] pt-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEligibilityVideo(video);
                                }}
                                title="Click to review or override billable eligibility"
                              >
                                <Badge tone={video.billingStatus === 'invoiced' ? 'success' : eligMeta.tone} dot={false}>
                                  {video.billingStatus === 'invoiced' ? 'Invoiced' : eligMeta.shortLabel}
                                </Badge>
                              </button>
                              <span
                                className={`text-[11.5px] tabular-nums font-medium ${
                                  revFull ? 'text-[var(--status-warning-text)]' : 'text-[var(--text-muted)]'
                                }`}
                              >
                                Rev {video.revisionCount}/{video.maxRevisions}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
          <p className="mt-2 text-[11.5px] text-[var(--text-muted)]">
            Tip: Drag any card between columns to update its status. You can also switch to Table view or open a video to change status with the keyboard.
          </p>
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/65 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  <th className="px-4 py-3">ID</th>
                  <th className="px-3 py-3">Video Title</th>
                  <th className="px-3 py-3">Client</th>
                  <th className="px-3 py-3 hidden lg:table-cell">Editor</th>
                  <th className="px-3 py-3 hidden xl:table-cell">Received</th>
                  <th className="px-3 py-3 hidden sm:table-cell">Deadline</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-center hidden md:table-cell">Revs</th>
                  <th className="px-3 py-3">Billable</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                {paged.items.map((video) => {
                  const client = clientMap.get(video.clientId);
                  const elig = resolveBillableEligibility(video);
                  const eligMeta = BILLABLE_ELIGIBILITY_META[elig];
                  return (
                    <tr
                      key={video.id}
                      onClick={() => navigate(`/videos/${video.id}`)}
                      className={`hover:bg-[var(--bg-warm-tint)]/45 cursor-pointer transition-colors ${video.archivedAt ? 'opacity-65' : ''}`}
                    >
                      <td className="px-4 py-3 font-mono text-[11.5px] text-[var(--text-muted)] whitespace-nowrap">
                        {video.id}
                      </td>
                      <td className="px-3 py-3 font-medium text-[var(--text-primary)] max-w-[230px] truncate">
                        {video.title}
                      </td>
                      <td className="px-3 py-3 text-[var(--text-secondary)] max-w-[140px] truncate">
                        {client?.channelName ?? 'Unknown'}
                      </td>
                      <td className="px-3 py-3 text-[var(--text-secondary)] hidden lg:table-cell">
                        {video.assignedEditor}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--text-muted)] hidden xl:table-cell whitespace-nowrap">
                        {formatShortDateIN(video.receivedDate)}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--text-secondary)] hidden sm:table-cell whitespace-nowrap">
                        {formatShortDateIN(video.deadline)}
                      </td>
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`Change status for ${video.title}`}
                          value={video.status}
                          onChange={(e) => void moveVideo(video.id, e.target.value as VideoStatus)}
                          className="h-8 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--text-primary)]"
                        >
                          {ORDERED_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {VIDEO_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-[var(--text-secondary)] hidden md:table-cell">
                        {video.revisionCount}/{video.maxRevisions}
                      </td>
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setEligibilityVideo(video)}
                          title="Review or override billable eligibility"
                        >
                          <Badge tone={video.billingStatus === 'invoiced' ? 'success' : eligMeta.tone}>
                            {video.billingStatus === 'invoiced' ? 'Invoiced' : eligMeta.shortLabel}
                          </Badge>
                        </button>
                      </td>
                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`View ${video.title}`}
                            onClick={() => navigate(`/videos/${video.id}`)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${video.title}`}
                            onClick={() => setEditingVideo(video)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={video.archivedAt ? `Restore ${video.title}` : `Archive ${video.title}`}
                            onClick={() => setArchiveTarget(video)}
                          >
                            {video.archivedAt ? (
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] bg-[var(--bg-subtle)]/35 px-5 py-3 text-[12.5px] text-[var(--text-muted)]">
            <div className="flex items-center gap-3">
              <span className="tabular-nums">
                Showing <strong className="font-medium text-[var(--text-primary)]">{paged.startNumber}</strong>–
                <strong className="font-medium text-[var(--text-primary)]">{paged.endNumber}</strong> of{' '}
                <strong className="font-medium text-[var(--text-primary)]">{paged.totalItems}</strong> videos
              </span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 text-[12px]"
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={paged.currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> Prev
              </Button>
              <span className="px-2 tabular-nums font-medium text-[var(--text-primary)]">
                {paged.currentPage} / {paged.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={paged.currentPage >= paged.totalPages}
                onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
              >
                Next <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <AddVideoModal open={addOpen} onClose={() => setAddOpen(false)} />
      <EditVideoModal open={Boolean(editingVideo)} onClose={() => setEditingVideo(null)} video={editingVideo} />
      <EligibilityDialog
        open={Boolean(eligibilityVideo)}
        onClose={() => setEligibilityVideo(null)}
        video={eligibilityVideo}
      />
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => void confirmArchive()}
        loading={archiveBusy}
        variant={archiveTarget?.archivedAt ? 'primary' : 'danger'}
        title={
          archiveTarget?.archivedAt
            ? `Restore "${archiveTarget.title}"?`
            : `Archive "${archiveTarget?.title}"?`
        }
        description={
          archiveTarget?.archivedAt
            ? 'This video will return to the active production queue.'
            : 'Archived videos remain preserved with all revision records, billing decisions, and audit history.'
        }
        confirmLabel={archiveTarget?.archivedAt ? 'Restore Video' : 'Archive Video'}
      />
    </div>
  );
}
