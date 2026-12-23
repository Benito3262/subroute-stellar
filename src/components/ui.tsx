export function PageHeader({
  kicker,
  title,
  copy,
}: {
  kicker: string;
  title: string;
  copy: string;
}) {
  return (
    <div className="mb-6">
      <div className="text-[11px] uppercase tracking-[0.18em] text-[#7ee0d0]">{kicker}</div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#8d97a6]">{copy}</p>
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="panel p-4">
      <div className="text-xs text-[#8d97a6]">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      {hint ? <div className="mt-1 text-xs text-[#8d97a6]">{hint}</div> : null}
    </div>
  );
}

export function shorten(value: string, size = 4) {
  if (!value) return "";
  return `${value.slice(0, size + 1)}…${value.slice(-size)}`;
}
