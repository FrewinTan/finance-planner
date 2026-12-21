// A stat card: icon and label, a big value, and a note underneath.
export default function Tile({ label, icon, value, note, tone, extra }) {
  return (
    <div className="tile">
      <span className="label">
        {icon && <span className="tile-icon">{icon}</span>}
        {label}
        {extra}
      </span>
      <span className={`value ${tone || ''}`}>{value}</span>
      {note && <span className="note">{note}</span>}
    </div>
  );
}
