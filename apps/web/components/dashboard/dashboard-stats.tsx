import { EyeIcon, FileTextIcon, InboxIcon, TrendingUpIcon } from "lucide-react";

import { Card } from "~/components/ui/card";

export function DashboardStats({
  forms,
  responses,
  views,
}: {
  forms: number;
  responses: number;
  views: number;
}) {
  const conversionRate = views === 0 ? "—" : `${((responses / views) * 100).toFixed(1)}%`;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard label="Total forms" value={forms} icon={<FileTextIcon />} />
      <StatCard label="Total responses" value={responses} icon={<InboxIcon />} />
      <StatCard label="Total views" value={views} icon={<EyeIcon />} />
      <StatCard label="Conversion rate" value={conversionRate} icon={<TrendingUpIcon />} />
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="flex-row items-center gap-3 p-4 shadow-none">
      <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-muted-foreground truncate text-xs">{label}</p>
        <p className="mt-1 text-xl font-semibold tabular-nums">
          {typeof value === "number" ? value.toLocaleString() : value}
        </p>
      </div>
    </Card>
  );
}
