import { useState } from 'react';
import { useData } from '../DataContext.jsx';
import { DAYS_SHORT } from '../lib/dates.js';

export default function ProfileModal({ empId, onClose }) {
  const { employees, days, unavail, updateEmployee, deleteEmployee, setEmployeeWeekUnavail } = useData();
  const emp = employees.find((e) => e.id === empId);
  const weekKeys = new Set(days.map((d) => d.key));

  const [name, setName] = useState(emp ? emp.name : '');
  const [hoursMin, setHoursMin] = useState(emp?.hoursMin || 0);
  const [hoursMax, setHoursMax] = useState(emp?.hoursMax ?? 35);
  const [dispo, setDispo] = useState([...(emp?.dispo || [1, 2, 3, 4, 5])]);
  const [unav, setUnav] = useState(unavail.filter((u) => u.employeeId === empId && weekKeys.has(u.date)).map((u) => u.date));

  if (!emp) return null;

  const fmt = new Intl.DateTimeFormat('fr-CA', { month: 'short', day: 'numeric' });

  const setMin = (v) => { let mn = v, mx = hoursMax; if (mn > mx) { mx = mn; setHoursMax(mx); } setHoursMin(mn); };
  const setMax = (v) => { let mx = v, mn = hoursMin; if (mx < mn) { mn = mx; setHoursMin(mn); } setHoursMax(mx); };
  const toggleDispo = (i) => setDispo((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));
  const toggleUnav = (ds) => setUnav((u) => (u.includes(ds) ? u.filter((x) => x !== ds) : [...u, ds]));

  const save = () => {
    updateEmployee({ ...emp, name: name.trim() || emp.name, hoursMin: parseInt(hoursMin) || 0, hoursMax: parseInt(hoursMax) || 0, dispo: [...dispo] });
    setEmployeeWeekUnavail(empId, [...unav]);
    onClose();
  };
  const remove = () => {
    if (!confirm('Supprimer ' + emp.name + ' définitivement ?')) return;
    deleteEmployee(empId);
    onClose();
  };

  return (
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <h2>Profil — {emp.name}</h2>

        <div className="section-title">Informations</div>
        <div className="form-group">
          <label>Nom complet</label>
          <input type="text" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="section-title">Heures souhaitées par semaine</div>
        <div className="form-group">
          <div className="range-wrap">
            <input type="range" min="0" max="44" step="1" value={hoursMin} onChange={(e) => setMin(parseInt(e.target.value))} />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Min&nbsp;<span className="range-val">{hoursMin}h</span></span>
          </div>
          <div className="range-wrap" style={{ marginTop: 10 }}>
            <input type="range" min="0" max="44" step="1" value={hoursMax} onChange={(e) => setMax(parseInt(e.target.value))} />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Max&nbsp;<span className="range-val">{hoursMax}h</span></span>
          </div>
        </div>

        <div className="section-title">Disponibilités générales (jours typiques)</div>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Jours où cet employé est habituellement disponible.</p>
        <div className="dispo-grid">
          {DAYS_SHORT.map((label, i) => (
            <div key={i} className={'dispo-day' + (dispo.includes(i) ? ' avail' : '')} onClick={() => toggleDispo(i)}>
              <div style={{ fontWeight: 500 }}>{label}</div>
            </div>
          ))}
        </div>

        <div className="section-title" style={{ marginTop: 16 }}>Indisponibilités cette semaine</div>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Jours spécifiques à bloquer pour la semaine affichée ({fmt.format(days[0].date)} – {fmt.format(days[6].date)}).</p>
        <div className="dispo-grid">
          {days.map((dy) => (
            <div key={dy.key} className={'dispo-day' + (unav.includes(dy.key) ? ' unavail-sel' : '')} onClick={() => toggleUnav(dy.key)}>
              <div style={{ fontWeight: 500 }}>{DAYS_SHORT[dy.weekday]}</div>
              <div style={{ fontSize: 10 }}>{fmt.format(dy.date)}</div>
            </div>
          ))}
        </div>

        <div className="modal-actions">
          <button className="btn btn-danger btn-sm" onClick={remove}><i className="ti ti-trash" /> Supprimer</button>
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={save}><i className="ti ti-check" /> Enregistrer</button>
        </div>
      </div>
    </div>
  );
}
