// Simple bar chart (no chart library). Used by the admin dashboard
// rows = [{ label: 'pending', value: 3 }, ...]
// If onSelect is given, each bar becomes a button that the admin can click
export function Chart({ title, rows, onSelect, selected }) {
  // The longest bar is 100% wide. Math.max(1, ...) avoids dividing by zero
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card">
      <h2>{title}</h2>
      {!rows.length && <p>No data for these dates.</p>}
      {rows.map((r) => {
        // The text and the colored bar of one row
        const content = <>
          <span>{r.label}: <strong>{r.value}</strong></span>
          <span className="bar" style={{ display: 'block', width: `${(r.value / max) * 100}%` }} />
        </>;
        // A clickable bar is a <button>, a normal bar is a <div>
        return onSelect
          ? <button key={r.label} type="button" className="bar-button" aria-pressed={selected === r.label}
              onClick={() => onSelect(r.label)}>{content}</button>
          : <div key={r.label}>{content}</div>;
      })}
    </section>
  );
}
