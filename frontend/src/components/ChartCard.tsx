import { useState, type ReactNode } from "react";

export interface TableData {
  columns: string[];
  rows: (string | number | null)[][];
}

interface Props {
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  tools?: ReactNode;
  table?: () => TableData;
  className?: string;
  children: ReactNode;
}

/** Card with an optional accessible table twin (toggled by the "Table" button). */
export function ChartCard({ title, subtitle, icon, tools, table, className, children }: Props) {
  const [showTable, setShowTable] = useState(false);
  const data = showTable && table ? table() : null;
  return (
    <section className={`card ${className ?? ""}`}>
      <div className="card-head">
        <div className="card-title">
          {icon && <span className="card-icon">{icon}</span>}
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>
        <div className="card-tools">
          {tools}
          {table && (
            <button className={`btn${showTable ? " active" : ""}`} onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
              Table
            </button>
          )}
        </div>
      </div>
      {data ? <DataTable data={data} /> : children}
    </section>
  );
}

export function DataTable({ data }: { data: TableData }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{data.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {data.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v ?? "–"}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label, inline }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; inline?: boolean;
}) {
  return (
    <div className={`segmented${inline ? " inline" : ""}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
