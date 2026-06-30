import { useData } from '../DataContext.jsx';
import { DAYS_SHORT, dateKey } from '../lib/dates.js';
import { shiftHours } from '../lib/shifts.js';
import { initials } from '../lib/dates.js';

export default function MatrixTab({ openShift, openAddEmp }) {
  const { employees, days, getShift, isUnavail, empWeekHours, clearWeek } = useData();
  const fmt = new Intl.DateTimeFormat('fr-CA', { month: 'short', day: 'numeric' });

  let totalShifts = 0, totalHours = 0;
  const conflictList = [], overList = [];

  const rows = employees.map((emp) => {
    const weekH = empWeekHours(emp.id);
    const maxH = emp.hoursMax || 0;
    const pct = maxH > 0 ? Math.min(100, Math.round((weekH / maxH) * 100)) : 0;
    const barColor = pct >= 100 ? '#E24B4A' : pct >= 85 ? '#EF9F27' : '#1D9E75';
    const hLabel = pct >= 100 ? 'var(--red-strong)' : pct >= 85 ? 'var(--amber-strong)' : 'var(--text-tertiary)';

    const cells = days.map((dy) => {
      const ds = dy.key;
      const shift = getShift(emp.id, ds);
      const unavail = isUnavail(emp.id, ds);
      const notInDispo = emp.dispo && !emp.dispo.includes(dy.weekday);
      const isBlocked = unavail || notInDispo;
      let content = null;

      if (shift && shift.type !== 'off') {
        const hasConflict = isBlocked;
        const hasOverhours = weekH > maxH && maxH > 0;
        if (hasConflict) conflictList.push({ name: emp.name, date: fmt.format(dy.date) });
        if (hasOverhours && !overList.find((o) => o.id === emp.id)) overList.push({ id: emp.id, name: emp.name, hours: weekH, max: maxH });
        const cls = hasConflict ? 's-conflict' : hasOverhours ? 's-overhours' : (shift.type === 'open' ? 's-open' : shift.type === 'close' ? 's-close' : shift.type === 'full' ? 's-full' : 's-open');
        let label = shift.type === 'open' ? '12–17h' : shift.type === 'close' ? '17–23h' : shift.type === 'full' ? '12–23h' : (shift.start ? shift.start + '–' + shift.end : '?');
        if (shift.note) label = shift.note;
        const icon = hasConflict ? <i className="ti ti-alert-triangle" style={{ fontSize: 10 }} /> : hasOverhours ? <i className="ti ti-clock" style={{ fontSize: 10 }} /> : null;
        content = <button className={'shift-pill ' + cls} onClick={() => openShift(emp.id, ds)}>{icon}{icon ? ' ' : ''}{label}</button>;
        totalShifts++; totalHours += shiftHours(shift);
      } else if (shift && shift.type === 'off') {
        content = <button className="shift-pill s-off" onClick={() => openShift(emp.id, ds)}>Congé</button>;
      }

      if (isBlocked && (!shift || shift.type === 'off')) {
        const reason = unavail ? 'Indispo' : 'Non dispo';
        content = <div className="unavail-bg"><span className="unavail-label"><i className="ti ti-ban" style={{ fontSize: 10, verticalAlign: -1 }} /> {reason}</span></div>;
      }

      return (
        <td key={ds}>
          <div className="cell-wrap">
            {content}
            <button className="add-btn" onClick={() => openShift(emp.id, ds)} title="Modifier le quart">+</button>
          </div>
        </td>
      );
    });

    return (
      <tr key={emp.id}>
        <td>
          <div className="emp-cell">
            <div className="avatar" style={{ background: emp.color + '22', color: emp.color }}>{initials(emp.name)}</div>
            <div className="emp-info">
              <span className="emp-name-text" title={emp.name}>{emp.name}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div className="hours-bar-wrap"><div className="hours-bar" style={{ width: pct + '%', background: barColor }} /></div>
                <span style={{ fontSize: 10, color: hLabel }}>{weekH}/{maxH}h</span>
              </div>
            </div>
          </div>
        </td>
        {cells}
      </tr>
    );
  });

  return (
    <div>
      {conflictList.length > 0 && (
        <div className="alert"><i className="ti ti-alert-triangle alert-icon" /><div className="alert-text">{conflictList.length} conflit{conflictList.length > 1 ? 's' : ''} d'indisponibilité : {conflictList.map((c) => c.name + ' (' + c.date + ')').join(', ')}</div></div>
      )}
      {overList.length > 0 && (
        <div className="alert alert-warn"><i className="ti ti-clock alert-icon alert-icon-amber" /><div className="alert-text alert-text-amber">Dépassement d'heures : {overList.map((o) => o.name + ' (' + o.hours + 'h / max ' + o.max + 'h)').join(', ')}</div></div>
      )}

      <div className="stats">
        <div className="stat-card"><div className="stat-val">{totalShifts}</div><div className="stat-label">Quarts planifiés</div></div>
        <div className="stat-card"><div className="stat-val">{totalHours}h</div><div className="stat-label">Heures totales</div></div>
        <div className="stat-card"><div className="stat-val" style={{ color: 'var(--red-strong)' }}>{conflictList.length}</div><div className="stat-label">Conflits dispo</div></div>
        <div className="stat-card"><div className="stat-val" style={{ color: 'var(--amber-strong)' }}>{overList.length}</div><div className="stat-label">Dépassements</div></div>
      </div>

      <div className="toolbar">
        <button className="btn btn-primary" onClick={openAddEmp}><i className="ti ti-plus" /> Employé</button>
        <button className="btn" onClick={() => { if (confirm('Vider tous les quarts de cette semaine ?')) clearWeek(); }}><i className="ti ti-refresh" /> Vider la semaine</button>
      </div>

      <div className="legend">
        <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>Légende :</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: '#5DCAA5' }} />Ouverture 12–17h</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: '#AFA9EC' }} />Fermeture 17–23h</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: '#EF9F27' }} />Journée complète</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: 'var(--red-border)' }} />Conflit dispo</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: '#EF9F27', outline: '2px solid #BA7517' }} />Dépassement heures</span>
      </div>

      <div className="schedule-wrap">
        <table>
          <thead>
            <tr>
              <th>Employé</th>
              {days.map((dy) => (
                <th key={dy.key}>{DAYS_SHORT[dy.weekday]}<br /><span style={{ fontWeight: 400, fontSize: 10 }}>{fmt.format(dy.date)}</span></th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
    </div>
  );
}
