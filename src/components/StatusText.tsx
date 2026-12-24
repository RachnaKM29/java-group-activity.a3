const STATUS_MAP: Record<string, { label: string; color: string }> = {
  AVAILABLE: { label: 'Available', color: 'text-emerald-700' },
  PAUSED: { label: 'Paused', color: 'text-amber-700' },
  BOOKED: { label: 'Booked', color: 'text-slate-600' },
  PENDING_APPROVAL: { label: 'Pending Approval', color: 'text-amber-700' },
  APPROVED: { label: 'Approved · Pay Due', color: 'text-blue-700' },
  REJECTED: { label: 'Rejected', color: 'text-red-700' },
  PAID: { label: 'Paid', color: 'text-emerald-700' },
  ACTIVE: { label: 'Active', color: 'text-emerald-700' },
  SCHEDULED: { label: 'Scheduled', color: 'text-blue-700' },
  COMPLETED: { label: 'Completed', color: 'text-slate-600' },
  CANCELLED: { label: 'Cancelled', color: 'text-slate-500' },
  PENDING: { label: 'Pending Review', color: 'text-amber-700' },
  SUSPENDED: { label: 'Suspended', color: 'text-red-700' },
  OPEN: { label: 'Open', color: 'text-red-700' },
  IN_REVIEW: { label: 'In Review', color: 'text-amber-700' },
  RESOLVED: { label: 'Resolved', color: 'text-emerald-700' },
  DISMISSED: { label: 'Dismissed', color: 'text-slate-500' },
  REFUNDED: { label: 'Refunded', color: 'text-slate-600' },
};

export function StatusText({ status }: { status: string }) {
  const entry = STATUS_MAP[status] || { label: status.replace(/_/g, ' '), color: 'text-slate-700' };
  return <span className={`font-medium text-xs whitespace-nowrap ${entry.color}`}>{entry.label}</span>;
}
