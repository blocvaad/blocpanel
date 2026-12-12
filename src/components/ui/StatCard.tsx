import Link from "next/link";
import type { IconType } from "@/components/icons";

interface Props {
  label: string; value: string|number; total?: number;
  icon: IconType; color: "blue"|"green"|"yellow"|"red"|"muted";
  href?: string; alert?: boolean;
}
// panel 65: הצבע של הכרטיס: האייקון בעיגול רך באותו גוון; המספר שחור, ואדום (או הגוון) רק כשהוא התראה.
const C = {
  blue:   { fg: "var(--brand)",  soft: "var(--brand-soft)" },
  green:  { fg: "var(--green)",  soft: "var(--green-soft)" },
  yellow: { fg: "var(--yellow)", soft: "var(--yellow-soft)" },
  red:    { fg: "var(--red)",    soft: "var(--red-soft)" },
  muted:  { fg: "var(--text-2)", soft: "var(--surface)" },
};

export default function StatCard({ label, value, total, icon: Icon, color, href, alert }: Props) {
  const c = C[color];
  const inner = (
    <div data-stat-card={color} className={alert ? "stat-tile alert" : "stat-tile"}>
      <div className="stat-dot" style={{ background: alert ? "var(--red-soft)" : c.soft, color: alert ? "var(--red)" : c.fg }}>
        <Icon size={22} />
      </div>
      <div style={{ minWidth: 0 }}>
        <p className="stat-num">{value}</p>
        <p className="stat-label">
          {label}{total !== undefined && <span style={{ color: "var(--text-3)" }}>{`, מתוך ${total}`}</span>}
        </p>
      </div>
    </div>
  );
  if (href) return <Link href={href} style={{ display: "block", textDecoration: "none", height: "100%" }}>{inner}</Link>;
  return inner;
}
