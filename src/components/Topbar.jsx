export default function Topbar({ title, onMenuClick }) {
  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button type="button" className="btn btn-secondary menu-toggle" onClick={onMenuClick}>
          Menu
        </button>
        <h2>{title}</h2>
      </div>
      <div className="topbar-meta">{today}</div>
    </header>
  );
}
