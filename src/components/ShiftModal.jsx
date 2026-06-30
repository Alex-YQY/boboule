import { useState } from 'react';
import { useData } from '../DataContext.jsx';
import { calcH, shiftHours } from '../lib/shifts.js';

export default function ShiftModal({ target, onClose }) {
  const { employees, getShift, isUnavail, empWeekHours, setShiftForCell } = useData();
  const { empId, date } = target;
  const emp = employees.find((e) => e.id === empId);
  const existing = getShift(empId, date);

  const [type, setType] = useState(existing ? existing.type : 'off');
  const [start, setStart] = useState(existing?.start || '12:00');
  const [end, setEnd] = useState(existing?.end || '18:00');
  const [note, setNote] = useState(existing?.note || '');

  const d = new Date(date + 'T12:00:00');
  const fmt = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', month: 'long', day: 'numeric' });
  const weekday = d.getDay();

  const unavail = isUnavail(empId, date);
  const notInDispo = emp?.dispo && !emp.dispo.includes(weekday);
  const showConflict = type !== 'off' && (unavail || notInDispo);
  const conflictReason = unavail ? 'indisponible ce jour spécifiquement' : 'généralement indisponible ce jour de la semaine';

  let hoursWarn = null;
  if (type !== 'off' && emp?.hoursMax > 0) {
    const newH = type === 'open' ? 5 : type === 'close' ? 6 : type === 'full' ? 11 : type === 'custom' ? calcH(start, end) : 0;
    const curH = shiftHours(existing);
    const weekH = empWeekHours(empId) - curH + newH;
    if (weekH > emp.hoursMax) hoursWarn = `Ce quart porterait ${emp.name} à ${weekH}h cette semaine (max souhaité : ${emp.hoursMax}h).`;
  }

  const save = () => {
    const data = { type };
    if (type === 'custom') { data.start = start; data.end = end; }
    if (note.trim()) data.note = note.trim();
    setShiftForCell(empId, date, data);
    onClose();
  };

  return (
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <h2>{(emp ? emp.name : '')} — {fmt.format(d)}</h2>
        {showConflict && (
          <div className="inline-err"><i className="ti ti-alert-triangle" style={{ fontSize: 15, flexShrink: 0 }} /><span>{(emp ? emp.name : 'Cet employé')} est {conflictReason}. Tu peux quand même forcer le quart.</span></div>
        )}
        {hoursWarn && (
          <div className="inline-warn"><i className="ti ti-clock" style={{ fontSize: 15, flexShrink: 0 }} /><span>{hoursWarn}</span></div>
        )}
        <div className="form-group">
          <label>Type de quart</label>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="off">Congé</option>
            <option value="open">Ouverture (12h – 17h)</option>
            <option value="close">Fermeture (17h – 23h)</option>
            <option value="full">Journée complète (12h – 23h)</option>
            <option value="custom">Personnalisé…</option>
          </select>
        </div>
        {type === 'custom' && (
          <>
            <div className="form-group">
              <label>Heure de début</label>
              <input type="time" min="12:00" max="23:00" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Heure de fin</label>
              <input type="time" min="12:00" max="23:00" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </>
        )}
        <div className="form-group">
          <label>Note (optionnelle)</label>
          <input type="text" placeholder="gérant, formation…" maxLength={20} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={save}>Enregistrer</button>
        </div>
      </div>
    </div>
  );
}
