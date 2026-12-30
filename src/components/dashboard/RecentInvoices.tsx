import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { VectorInvoiceRupee } from '../brand/StudioIcons';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { formatINR } from '../../lib/money';
import { formatShortDateIN } from '../../lib/dates';
import { getEffectiveInvoiceStatus } from '../../store/selectors';
import type { Client, Invoice } from '../../types/domain';
import { INVOICE_STATUS_META } from '../../types/domain';

export function RecentInvoices({
  invoices,
  clientMap,
  onPayInvoice,
}: {
  invoices: Invoice[];
  clientMap: Map<string, Client>;
  onPayInvoice: (invoiceId: string) => void;
}) {
  return (
    <section className="card-surface flex flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <VectorInvoiceRupee className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Recent Invoices</h2>
        </div>
        <Link
          to="/invoices"
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-primary)] hover:underline"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {invoices.length === 0 ? (
        <div className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">
          No invoices generated yet. Click “Create Invoice” to get started.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/65 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <th className="px-5 py-2.5">Invoice</th>
                <th className="px-3 py-2.5">Client</th>
                <th className="px-3 py-2.5 hidden sm:table-cell">Due</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
              {invoices.map((inv) => {
                const eff = getEffectiveInvoiceStatus(inv);
                const meta = INVOICE_STATUS_META[eff];
                const client = clientMap.get(inv.clientId);
                const canPay = eff !== 'paid' && eff !== 'cancelled' && eff !== 'draft' && inv.balancePaise > 0;
                return (
                  <tr key={inv.id} className="hover:bg-[var(--bg-warm-tint)]/45 transition-colors">
                    <td className="px-5 py-3 font-medium text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                      <Link to={`/invoices/${inv.id}`} className="hover:text-[var(--accent-primary)] hover:underline">
                        {inv.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-[var(--text-secondary)] max-w-[160px] truncate">
                      {client?.channelName ?? 'Unknown'}
                    </td>
                    <td className="px-3 py-3 text-[var(--text-muted)] tabular-nums whitespace-nowrap hidden sm:table-cell">
                      {formatShortDateIN(inv.dueDate)}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                      {formatINR(inv.grandTotalPaise, { compact: true })}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {canPay ? (
                        <Button variant="secondary" size="sm" onClick={() => onPayInvoice(inv.id)}>
                          Record Pay
                        </Button>
                      ) : (
                        <span className="text-[12px] text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
