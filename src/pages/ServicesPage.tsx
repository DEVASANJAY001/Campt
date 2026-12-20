import { useState } from 'react';
import { Database } from 'lucide-react';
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--text-muted)]">
          Default INR service catalog used across billing &amp; client overrides · Full add/edit service editor coming in Phase 5
        </p>
        {firebaseConfigured && state.services.length === 0 && (
          <Button variant="primary" size="sm" loading={seeding} onClick={() => void handleInitDefaults()}>
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Initialize Default Services
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {state.services.map((srv) => (
          <div key={srv.id} className="card-surface p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge tone={srv.category === 'editing' ? 'info' : srv.category === 'management' ? 'success' : 'neutral'} dot={false}>
                  {srv.category.toUpperCase()}
                </Badge>
                <span className="text-[11.5px] font-medium text-[var(--text-muted)]">
                  {srv.isActive ? 'Active' : 'Disabled'}
                </span>
              </div>
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">{srv.name}</h2>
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
        ))}
      </div>

      <div className="card-surface p-5">
        <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)] mb-3">
          Example Monthly Packages (Configurable per Client)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
          <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-4 space-y-1.5">
            <p className="font-semibold text-[var(--text-primary)]">20 Videos Package</p>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Editing (20 × ₹300)</span>
              <span className="tabular-nums">₹6,000.00</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Channel Management</span>
              <span className="tabular-nums">₹1,500.00</span>
            </div>
            <div className="flex justify-between font-semibold text-[var(--text-primary)] border-t border-[var(--border-default)] pt-1.5">
              <span>Total / Month</span>
              <span className="tabular-nums">₹7,500.00</span>
            </div>
          </div>

          <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-4 space-y-1.5">
            <p className="font-semibold text-[var(--text-primary)]">25 Videos Package</p>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Editing (25 × ₹300)</span>
              <span className="tabular-nums">₹7,500.00</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Channel Management</span>
              <span className="tabular-nums">₹1,500.00</span>
            </div>
            <div className="flex justify-between font-semibold text-[var(--text-primary)] border-t border-[var(--border-default)] pt-1.5">
              <span>Total / Month</span>
              <span className="tabular-nums">₹9,000.00</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
