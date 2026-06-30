import { useState } from 'react';
import { useData } from '../DataContext.jsx';
import { WDAY_LABELS, WDAY_FULL, POS_TO_WDAY } from '../lib/dates.js';
import { TIME_OPTS, fmtHm, calcH } from '../lib/shifts.js';
import { generate } from '../lib/scheduler.js';
import { newId } from '../lib/constants.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function GeneratorTab() {
  const { employees, shiftReqs, days, getShift, isUnavail, replaceShiftReqs, applyGenerated } = useData();
  const [hardMax, setHardMax] = useState(true);
  const [hitMin, setHitMin] = useState(true);
  const [mode, setMode] = useState('overwrite');
  const [report, setReport] = useState(null);

  const update = (next) => replaceShiftReqs(next);
  const setField = (i, field, val) => {
    const next = shiftReqs.map((r) => ({ ...r, days: [...r.days] }));
    if (field === 'count') next[i].count = Math.max(1, Math.min(20, parseInt(val) || 1));
    else next[i][field] = val;
    update(next);
  };
  const toggleDay = (i, wd) => {
    const next = shiftReqs.map((r) => ({ ...r, days: [...r.days] }));
    const d = next[i].days, k = d.indexOf(wd);
    if (k >= 0) d.splice(k, 1); else d.push(wd);
    update(next);
  };
  const setDays = (i, which) => {
    const next = shiftReqs.map((r) => ({ ...r, days: [...r.days] }));
    next[i].days = which === 'week' ? [1, 2, 3, 4, 5] : which === 'weekend' ? [0, 6] : [0, 1, 2, 3, 4, 5, 6];
    update(next);
  };
  const addReq = () => update([...shiftReqs, { id: newId(), start: '17:00', end: '23:00', count: 1, days: [1, 2, 3, 4, 5] }]);
  const delReq = (i) => update(shiftReqs.filter((_, k) => k !== i));

  const run = () => {
    const opts = { hardMax, hitMin, mode };
    const result = generate(employees, shiftReqs, days, opts, { getShift, isUnavail });
    if (result.totalSlots === 0) { setReport({ status: 'nodemand' }); return; }
    applyGenerated(result.assignments, mode);
    setReport({ status: 'ok', result, opts });
  };

  return (
    <div>
      <div className="gen-intro">
        <i className="ti ti-sparkles" />
        <div>Définis tes créneaux (heures, nombre de personnes, jours concernés) et le générateur remplit l'horaire de la semaine affichée en respectant les disponibilités et les heures souhaitées de chacun. <strong>Personne n'est jamais placé un jour où il est indisponible.</strong></div>
      </div>

      <div className="gen-section-title">Créneaux requis</div>
      <p className="gen-hint">Un créneau = une plage horaire, un nombre de personnes, et les jours où il s'applique. Le générateur place les bonnes personnes dans chaque créneau.</p>

      {shiftReqs.length === 0 && <p className="gen-hint" style={{ fontStyle: 'italic' }}>Aucun créneau pour l'instant.</p>}

      {shiftReqs.map((r, i) => {
        const h = calcH(r.start, r.end);
        return (
          <div className="req-card" key={r.id || i}>
            <div className="req-top">
              <select value={r.start} onChange={(e) => setField(i, 'start', e.target.value)}>
                {TIME_OPTS.map((t) => <option key={t} value={t}>{fmtHm(t)}</option>)}
              </select>
              <span className="req-arrow">→</span>
              <select value={r.end} onChange={(e) => setField(i, 'end', e.target.value)}>
                {TIME_OPTS.map((t) => <option key={t} value={t}>{fmtHm(t)}</option>)}
              </select>
              <span className="req-mult">×</span>
              <input type="number" min="1" max="20" value={r.count || 1} onChange={(e) => setField(i, 'count', e.target.value)} />
              <span className="req-h">{h > 0 ? h + 'h' : <span style={{ color: 'var(--red-strong)' }}>⚠ fin ≤ début</span>}</span>
              <button className="req-del" title="Supprimer" onClick={() => delReq(i)}><i className="ti ti-x" /></button>
            </div>
            <div className="req-days">
              <span className="req-preset" onClick={() => setDays(i, 'week')}>Semaine</span>
              <span className="req-preset" onClick={() => setDays(i, 'weekend')}>Week-end</span>
              <span className="req-preset" onClick={() => setDays(i, 'all')}>Tous</span>
              <span className="req-chips">
                {WDAY_LABELS.map((lab, p) => {
                  const wd = POS_TO_WDAY[p];
                  const on = (r.days || []).includes(wd);
                  return <span key={p} className={'req-chip' + (on ? ' on' : '')} title={WDAY_FULL[p]} onClick={() => toggleDay(i, wd)}>{lab}</span>;
                })}
              </span>
            </div>
          </div>
        );
      })}

      <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={addReq}><i className="ti ti-plus" /> Ajouter un créneau</button>

      <div className="gen-section-title" style={{ marginTop: 24 }}>Options</div>
      <div className="gen-opts">
        <label className="switch-row"><span>Respecter les heures max (limite stricte)</span><span className="switch"><input type="checkbox" checked={hardMax} onChange={(e) => setHardMax(e.target.checked)} /><span className="slider" /></span></label>
        <label className="switch-row"><span>Viser les heures min souhaitées</span><span className="switch"><input type="checkbox" checked={hitMin} onChange={(e) => setHitMin(e.target.checked)} /><span className="slider" /></span></label>
      </div>
      <div className="form-group" style={{ maxWidth: 340, marginTop: 14 }}>
        <label>Mode</label>
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="overwrite">Remplacer tout l'horaire de la semaine</option>
          <option value="fill">Compléter (garder les quarts déjà placés)</option>
        </select>
      </div>

      <div className="toolbar" style={{ marginTop: 16 }}>
        <button className="btn btn-primary" onClick={run}><i className="ti ti-sparkles" /> Générer l'horaire</button>
      </div>

      <GenReport report={report} employees={employees} days={days} />
    </div>
  );
}

function GenReport({ report, employees, days }) {
  if (!report) return null;
  if (report.status === 'nodemand') {
    return <div className="alert alert-warn"><i className="ti ti-info-circle alert-icon alert-icon-amber" /><div className="alert-text alert-text-amber">Aucun créneau valide défini. Ajoute au moins un créneau (heures + jours + nombre de personnes), puis relance.</div></div>;
  }
  const { result, opts } = report;
  const fmt = new Intl.DateTimeFormat('fr-CA', { weekday: 'long', day: 'numeric', month: 'short' });
  const hoursByEmp = result.hours;
  let nShifts = result.assignments.length;
  let nHours = result.assignments.reduce((t, a) => t + (a.data.type === 'open' ? 5 : a.data.type === 'close' ? 6 : a.data.type === 'full' ? 11 : calcH(a.data.start, a.data.end)), 0);
  const understaff = result.understaff;
  const missing = understaff.length;
  const underMin = employees.filter((e) => e.hoursMin > 0 && (hoursByEmp[e.id] || 0) < e.hoursMin);
  const overMax = employees.filter((e) => e.hoursMax > 0 && (hoursByEmp[e.id] || 0) > e.hoursMax);
  const ok = missing === 0;

  const agg = {};
  understaff.forEach((u) => { const k = u.pos + '|' + u.start + '|' + u.end; if (!agg[k]) agg[k] = { pos: u.pos, start: u.start, end: u.end, n: 0 }; agg[k].n++; });
  const withHours = employees.filter((e) => (hoursByEmp[e.id] || 0) > 0).sort((a, b) => (hoursByEmp[b.id] || 0) - (hoursByEmp[a.id] || 0));

  return (
    <>
      <div className={'alert ' + (ok ? 'alert-ok' : 'alert-warn')}>
        <i className={'ti ' + (ok ? 'ti-circle-check' : 'ti-alert-triangle') + ' alert-icon ' + (ok ? '' : 'alert-icon-amber')} style={ok ? { color: 'var(--green-text)' } : undefined} />
        <div className={'alert-text ' + (ok ? 'alert-text-ok' : 'alert-text-amber')}>
          {(opts.mode === 'fill' ? 'Complété' : 'Généré')} : {nShifts} quart{nShifts > 1 ? 's' : ''} ajouté{nShifts > 1 ? 's' : ''} ({nHours}h). {ok ? 'Tous les créneaux sont comblés.' : missing + ' poste' + (missing > 1 ? 's' : '') + ' non comblé' + (missing > 1 ? 's' : '') + ' — voir ci-dessous.'}
        </div>
      </div>
      {Object.values(agg).length > 0 && (
        <div className="gen-report-block">
          <div className="gen-report-h"><i className="ti ti-user-exclamation" /> Postes non comblés</div>
          <ul>{Object.values(agg).map((u, i) => <li key={i}>{cap(fmt.format(days[u.pos].date))} — {fmtHm(u.start)}–{fmtHm(u.end)} : {u.n} manquant{u.n > 1 ? 's' : ''} <span className="gen-muted">(aucun employé de plus disponible)</span></li>)}</ul>
        </div>
      )}
      {underMin.length > 0 && (
        <div className="gen-report-block">
          <div className="gen-report-h"><i className="ti ti-clock-down" /> Sous les heures minimum</div>
          <ul>{underMin.map((e) => <li key={e.id}>{e.name} : {hoursByEmp[e.id] || 0}h <span className="gen-muted">(min souhaité {e.hoursMin}h)</span></li>)}</ul>
        </div>
      )}
      {overMax.length > 0 && (
        <div className="gen-report-block">
          <div className="gen-report-h"><i className="ti ti-clock-up" /> Au-dessus des heures max</div>
          <ul>{overMax.map((e) => <li key={e.id}>{e.name} : {hoursByEmp[e.id] || 0}h <span className="gen-muted">(max souhaité {e.hoursMax}h)</span></li>)}</ul>
        </div>
      )}
      {withHours.length > 0 && (
        <div className="gen-report-block">
          <div className="gen-report-h"><i className="ti ti-list-check" /> Heures attribuées</div>
          <div className="gen-hours-grid">
            {withHours.map((e) => {
              const over = e.hoursMax > 0 && (hoursByEmp[e.id] || 0) > e.hoursMax;
              return <div className="gen-hours-chip" key={e.id}><span className="dot" style={{ background: e.color }} />{e.name} <strong style={over ? { color: 'var(--red-strong)' } : undefined}>{hoursByEmp[e.id] || 0}h</strong></div>;
            })}
          </div>
        </div>
      )}
    </>
  );
}
