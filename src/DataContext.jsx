import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { store, backendName } from './lib/store.js';
import { getWeekDays, dateKey, getMonday } from './lib/dates.js';
import { shiftHours } from './lib/shifts.js';
import { newId } from './lib/constants.js';

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

// Accepts both the new flat export ({employees, shifts, unavail, shiftReqs})
// and the original HTML app backup ({employees, scheduleData, unavailData, shiftReqs}).
function normalizeImport(payload) {
  const employees = (payload.employees || []).map((e) => ({
    id: String(e.id ?? newId()),
    name: e.name,
    color: e.color || '#1D9E75',
    hoursMin: e.hoursMin ?? 0,
    hoursMax: e.hoursMax ?? 35,
    dispo: Array.isArray(e.dispo) ? e.dispo : [1, 2, 3, 4, 5],
  }));

  let shifts = [];
  let unavail = [];

  if (Array.isArray(payload.shifts)) {
    // v2 flat format
    shifts = payload.shifts.map((s) => ({ id: s.id || newId(), employeeId: String(s.employeeId), date: s.date, type: s.type, start: s.start, end: s.end, note: s.note }));
    unavail = (payload.unavail || []).map((u) => ({ id: u.id || newId(), employeeId: String(u.employeeId), date: u.date }));
  } else if (payload.scheduleData) {
    // v1 nested format: scheduleData[weekKey][empId][dateKey] = {type,...}
    Object.values(payload.scheduleData).forEach((byEmp) => {
      Object.entries(byEmp).forEach(([empId, byDate]) => {
        Object.entries(byDate).forEach(([date, data]) => {
          if (!data || !data.type) return;
          shifts.push({ id: newId(), employeeId: String(empId), date, type: data.type, start: data.start, end: data.end, note: data.note });
        });
      });
    });
    Object.values(payload.unavailData || {}).forEach((byEmp) => {
      Object.entries(byEmp).forEach(([empId, dates]) => {
        (dates || []).forEach((date) => unavail.push({ id: newId(), employeeId: String(empId), date }));
      });
    });
  }

  const shiftReqs = (payload.shiftReqs || []).map((r) => ({ id: r.id || newId(), start: r.start, end: r.end, count: r.count || 1, days: Array.isArray(r.days) ? r.days : [] }));

  return { employees, shifts, unavail, shiftReqs };
}

export function DataProvider({ children }) {
  const [employees, setEmployees] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [unavail, setUnavail] = useState([]);
  const [shiftReqs, setShiftReqs] = useState([]);
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    store.load()
      .then((d) => { if (!alive) return; setEmployees(d.employees); setShifts(d.shifts); setUnavail(d.unavail); setShiftReqs(d.shiftReqs); setLoading(false); })
      .catch((e) => { if (!alive) return; console.error(e); setError(e.message || String(e)); setLoading(false); });
    return () => { alive = false; };
  }, []);

  const days = useMemo(
    () => getWeekDays(weekStart).map((date) => ({ date, key: dateKey(date), weekday: date.getDay() })),
    [weekStart]
  );
  const weekKeys = useMemo(() => new Set(days.map((d) => d.key)), [days]);

  const getShift = useCallback(
    (empId, ds) => shifts.find((s) => s.employeeId === empId && s.date === ds) || null,
    [shifts]
  );
  const isUnavail = useCallback(
    (empId, ds) => unavail.some((u) => u.employeeId === empId && u.date === ds),
    [unavail]
  );
  const empWeekHours = useCallback(
    (empId) => shifts.filter((s) => s.employeeId === empId && weekKeys.has(s.date)).reduce((t, s) => t + shiftHours(s), 0),
    [shifts, weekKeys]
  );

  const changeWeek = (dir) => setWeekStart((w) => { const d = new Date(w); d.setDate(d.getDate() + dir * 7); return d; });

  /* ---- shift cell editing ---- */
  const setShiftForCell = async (empId, ds, data) => {
    // data null or {type:'off'} => remove the shift
    if (!data || data.type === 'off') {
      setShifts((arr) => arr.filter((s) => !(s.employeeId === empId && s.date === ds)));
      try { await store.deleteShift(empId, ds); } catch (e) { console.error(e); }
      return;
    }
    const row = { id: newId(), employeeId: empId, date: ds, ...data };
    setShifts((arr) => [...arr.filter((s) => !(s.employeeId === empId && s.date === ds)), row]);
    try { await store.upsertShift(row); } catch (e) { console.error(e); }
  };

  /* ---- employees ---- */
  const addEmployee = async (emp) => {
    const row = { id: newId(), color: emp.color, name: emp.name, hoursMin: emp.hoursMin ?? 0, hoursMax: emp.hoursMax ?? 35, dispo: emp.dispo ?? [1, 2, 3, 4, 5] };
    setEmployees((arr) => [...arr, row]);
    try { await store.upsertEmployee(row); } catch (e) { console.error(e); }
    return row;
  };
  const updateEmployee = async (emp) => {
    setEmployees((arr) => arr.map((e) => (e.id === emp.id ? emp : e)));
    try { await store.upsertEmployee(emp); } catch (e) { console.error(e); }
  };
  const deleteEmployee = async (id) => {
    setEmployees((arr) => arr.filter((e) => e.id !== id));
    setShifts((arr) => arr.filter((s) => s.employeeId !== id));
    setUnavail((arr) => arr.filter((u) => u.employeeId !== id));
    try { await store.deleteEmployee(id); } catch (e) { console.error(e); }
  };

  /* ---- per-week unavailability for one employee (replaces the week's set) ---- */
  const setEmployeeWeekUnavail = async (empId, dateStrs) => {
    const wanted = new Set(dateStrs);
    const current = unavail.filter((u) => u.employeeId === empId && weekKeys.has(u.date)).map((u) => u.date);
    const toAdd = dateStrs.filter((d) => !current.includes(d));
    const toRemove = current.filter((d) => !wanted.has(d));
    setUnavail((arr) => {
      let next = arr.filter((u) => !(u.employeeId === empId && weekKeys.has(u.date) && !wanted.has(u.date)));
      toAdd.forEach((d) => next.push({ id: newId(), employeeId: empId, date: d }));
      return next;
    });
    try {
      for (const d of toRemove) await store.setUnavail(empId, d, false);
      for (const d of toAdd) await store.setUnavail(empId, d, true);
    } catch (e) { console.error(e); }
  };

  /* ---- shift requirements ---- */
  const replaceShiftReqs = async (reqs) => {
    const withIds = reqs.map((r) => ({ ...r, id: r.id || newId() }));
    setShiftReqs(withIds);
    try { await store.replaceShiftReqs(withIds); } catch (e) { console.error(e); }
  };

  /* ---- apply a generated schedule ---- */
  const applyGenerated = async (assignments, mode) => {
    const rows = assignments.map((a) => ({ id: newId(), employeeId: a.employeeId, date: a.date, ...a.data }));
    if (mode === 'overwrite') {
      const dateSet = new Set(days.map((d) => d.key));
      setShifts((arr) => [...arr.filter((s) => !dateSet.has(s.date)), ...rows]);
      try { await store.deleteShiftsForDates([...dateSet]); await store.bulkUpsertShifts(rows); } catch (e) { console.error(e); }
    } else {
      setShifts((arr) => {
        const next = arr.slice();
        rows.forEach((row) => {
          const i = next.findIndex((s) => s.employeeId === row.employeeId && s.date === row.date);
          if (i >= 0) next[i] = row; else next.push(row);
        });
        return next;
      });
      try { await store.bulkUpsertShifts(rows); } catch (e) { console.error(e); }
    }
  };

  /* ---- clear the visible week ---- */
  const clearWeek = async () => {
    const dateSet = new Set(days.map((d) => d.key));
    setShifts((arr) => arr.filter((s) => !dateSet.has(s.date)));
    try { await store.deleteShiftsForDates([...dateSet]); } catch (e) { console.error(e); }
  };

  const importAll = async (payload) => {
    const norm = normalizeImport(payload);
    setEmployees(norm.employees);
    setShifts(norm.shifts);
    setUnavail(norm.unavail);
    setShiftReqs(norm.shiftReqs.length ? norm.shiftReqs : shiftReqs);
    try { await store.replaceAll(norm); } catch (e) { console.error(e); }
  };

  const exportData = () => {
    const payload = { app: 'BobouleSched', version: 2, exportedAt: new Date().toISOString(), employees, shifts, unavail, shiftReqs };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'boboule-horaires-' + dateKey(new Date()) + '.json';
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const value = {
    employees, shifts, unavail, shiftReqs, days, weekStart, loading, error, backendName,
    getShift, isUnavail, empWeekHours,
    changeWeek, setShiftForCell, addEmployee, updateEmployee, deleteEmployee,
    setEmployeeWeekUnavail, replaceShiftReqs, applyGenerated, clearWeek, exportData, importAll,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
