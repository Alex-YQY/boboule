import { useRef } from 'react';
import { useData } from '../DataContext.jsx';
import { DAYS_SHORT, initials } from '../lib/dates.js';

export default function EmployeesTab({ openProfile, openAddEmp }) {
  const { employees, empWeekHours, exportData, importAll } = useData();
  const fileRef = useRef(null);

  const onFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.employees)) throw new Error('format');
        if (!confirm('Remplacer toutes les données actuelles par cette sauvegarde ?\n(employés, horaires, disponibilités, créneaux)')) { e.target.value = ''; return; }
        importAll(data);
        e.target.value = '';
        alert('Sauvegarde importée. Tout est de retour.');
      } catch (err) {
        alert('Fichier invalide. Choisis un fichier de sauvegarde Boboule (.json).');
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <div className="toolbar">
        <button className="btn btn-primary" onClick={openAddEmp}><i className="ti ti-plus" /> Ajouter un employé</button>
        <button className="btn" onClick={exportData}><i className="ti ti-download" /> Sauvegarder mes données</button>
        <button className="btn" onClick={() => fileRef.current && fileRef.current.click()}><i className="ti ti-upload" /> Importer une sauvegarde</button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      </div>
      <p className="gen-hint" style={{ marginTop: -4, marginBottom: 14 }}>La sauvegarde contient <strong>tout</strong> : employés, horaires, disponibilités et créneaux. Avec le stockage cloud (Supabase) tes données sont déjà conservées en ligne ; la sauvegarde reste pratique comme copie de secours.</p>

      <div className="emp-list">
        {employees.map((emp) => {
          const weekH = empWeekHours(emp.id);
          const pct = emp.hoursMax > 0 ? Math.min(100, Math.round((weekH / emp.hoursMax) * 100)) : 0;
          const barColor = pct >= 100 ? '#E24B4A' : pct >= 85 ? '#EF9F27' : '#1D9E75';
          const dispoLabels = (emp.dispo || []).map((d) => DAYS_SHORT[d]).join(', ') || 'Aucun jour';
          return (
            <div className="emp-list-row" key={emp.id}>
              <div className="emp-list-left">
                <div className="avatar" style={{ background: emp.color + '22', color: emp.color, width: 32, height: 32, fontSize: 11, flexShrink: 0 }}>{initials(emp.name)}</div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{emp.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3, flexWrap: 'wrap' }}>
                    <span className="chip"><i className="ti ti-clock" style={{ fontSize: 11 }} />&nbsp;{emp.hoursMin || 0}–{emp.hoursMax || '?'}h/sem</span>
                    <span className="chip chip-green"><i className="ti ti-check" style={{ fontSize: 11 }} />&nbsp;{dispoLabels}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5 }}>
                    <div className="hours-bar-wrap" style={{ width: 100 }}><div className="hours-bar" style={{ width: pct + '%', background: barColor }} /></div>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{weekH}h planifiées cette semaine</span>
                  </div>
                </div>
              </div>
              <button className="btn btn-sm" onClick={() => openProfile(emp.id)}><i className="ti ti-edit" /> Modifier</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
