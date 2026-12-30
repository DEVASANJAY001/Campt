import { useState } from 'react';
import { Database, Clapperboard, Youtube, Layers } from 'lucide-react';
import { useDataStore } from '../store/dataStore';
import { formatINR } from '../lib/money';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export function ServicesPage() {
  const { state, firebaseConfigured, initializeDefaultServices } = useDataStore();
  const { pushToast } = useToast();
  const [seeding, setSeeding] = useState(false);

  const handleInitDefaults = async () => {
    setSeeding(true);
    try {
      await initializeDefaultServices();
      pushToast('Initialized default INR service catalog in Cloud Firestore.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to initialize services.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
            Rate Card &amp; Catalog
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Default INR service rates &amp; packages.
          </p>
        </div>
        {firebaseConfigured && state.services.length === 0 && (
          <Button variant="primary" size="sm" loading={seeding} onClick={() => void handleInitDefaults()}>
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Initialize Default Services
          </Button>
        )}
      </div>

      <section aria-labelledby="service-catalog-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="service-catalog-heading"
            className="text-[12px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]"
          >
            Service Catalog ({state.services.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.services.map((srv) => {
            const CategoryIcon =
              srv.category === 'editing'
                ? Clapperboard
                : srv.category === 'management'
                  ? Youtube
                  : Layers;

            return (
              <div key={srv.id} className="card-surface card-interactive p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border ${
                          srv.category === 'editing'
                            ? 'border-[#0d9488]/25 bg-[var(--status-info-bg)] text-[var(--status-info-text)]'
                            : srv.category === 'management'
                              ? 'border-[#16a34a]/25 bg-[var(--status-success-bg)] text-[var(--status-success-text)]'
                              : 'border-[var(--border-default)] bg-[var(--bg-warm-tint)] text-[var(--accent-primary)]'
                        }`}
                      >
                        <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <Badge
                        tone={srv.category === 'editing' ? 'info' : srv.category === 'management' ? 'success' : 'neutral'}
                        dot={false}
                      >
                        {srv.category.toUpperCase()}
                      </Badge>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-muted)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: srv.isActive ? 'var(--status-success-dot)' : 'var(--status-neutral-dot)',
                        }}
                        aria-hidden="true"
                      />
                      {srv.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{srv.name}</h3>
                  <p className="mt-1.5 text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                    {srv.description}
                  </p>
                </div>

                <div className="border-t border-[var(--border-default)] pt-3 flex items-baseline justify-between">
                  <span className="text-[12px] text-[var(--text-muted)]">Default rate</span>
                  <span className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                    {srv.pricingMode === 'custom'
                      ? 'Custom'
                      : srv.pricingMode === 'starting_at'
                        ? `From ${formatINR(srv.defaultPricePaise, { compact: true })}`
                        : `${formatINR(srv.defaultPricePaise, { compact: true })} / ${srv.unitLabel}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="example-packages-heading" className="card-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="example-packages-heading"
              className="text-[15px] font-semibold text-[var(--text-primary)]"
            >
              Example Monthly Packages (Configurable per Client)
            </h2>
            <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
              Standard baseline templates used when onboarding creator retainers.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
          <div className="card-warm p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">20 Videos Package</p>
              <Badge tone="neutral" dot={false}>
                Standard
              </Badge>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Editing (20 × ₹300)</span>
              <span className="tabular-nums">₹6,000.00</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Channel Management</span>
              <span className="tabular-nums">₹1,500.00</span>
            </div>
            <div className="flex justify-between font-semibold text-[var(--text-primary)] border-t border-[var(--border-default)] pt-2">
              <span>Total / Month</span>
              <span className="tabular-nums">₹7,500.00</span>
            </div>
          </div>

          <div className="card-warm border-[var(--accent-primary)]/35 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">25 Videos Package</p>
              <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-soft-text)]">
                Popular
              </span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Editing (25 × ₹300)</span>
              <span className="tabular-nums">₹7,500.00</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Channel Management</span>
              <span className="tabular-nums">₹1,500.00</span>
            </div>
            <div className="flex justify-between font-semibold text-[var(--text-primary)] border-t border-[var(--border-default)] pt-2">
              <span>Total / Month</span>
              <span className="tabular-nums text-[var(--accent-soft-text)]">₹9,000.00</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
