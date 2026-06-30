// Storage backend: Supabase when configured (env vars set), otherwise local browser storage.
// Both expose the same async interface so the rest of the app is backend-agnostic.
import { supabase, hasSupabase } from './supabase.js';
import { defaultEmployees, defaultShiftReqs, newId } from './constants.js';

export const backendName = hasSupabase ? 'supabase' : 'local';

/* ---------- mapping between app shapes (camelCase) and DB columns (snake_case) ---------- */
const empFromRow = (r) => ({ id: r.id, name: r.name, color: r.color, hoursMin: r.hours_min, hoursMax: r.hours_max, dispo: r.dispo || [] });
const empToRow = (e) => ({ id: e.id, name: e.name, color: e.color, hours_min: e.hoursMin, hours_max: e.hoursMax, dispo: e.dispo || [] });
const shiftFromRow = (r) => ({ id: r.id, employeeId: r.employee_id, date: r.date, type: r.type, start: r.start_time || undefined, end: r.end_time || undefined, note: r.note || undefined });
const shiftToRow = (s) => ({ id: s.id || newId(), employee_id: s.employeeId, date: s.date, type: s.type, start_time: s.start || null, end_time: s.end || null, note: s.note || null });
const reqFromRow = (r) => ({ id: r.id, start: r.start_time, end: r.end_time, count: r.count, days: r.days || [] });
const reqToRow = (r) => ({ id: r.id || newId(), start_time: r.start, end_time: r.end, count: r.count, days: r.days || [] });

/* =========================================================================
   LOCAL STORAGE BACKEND
   ========================================================================= */
const LS_KEY = 'boboule_data_v1';
function lsRead() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) return JSON.parse(raw); } catch (e) {}
  return null;
}
function lsWrite(data) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) {}
}
function lsState() {
  let d = lsRead();
  if (!d) { d = { employees: defaultEmployees(), shifts: [], unavail: [], shiftReqs: defaultShiftReqs() }; lsWrite(d); }
  if (!Array.isArray(d.shiftReqs) || !d.shiftReqs.length) { d.shiftReqs = defaultShiftReqs(); lsWrite(d); }
  return d;
}

const localBackend = {
  async load() { return structuredClone(lsState()); },
  async upsertEmployee(emp) {
    const d = lsState();
    const i = d.employees.findIndex((e) => e.id === emp.id);
    if (i >= 0) d.employees[i] = emp; else d.employees.push(emp);
    lsWrite(d);
  },
  async deleteEmployee(id) {
    const d = lsState();
    d.employees = d.employees.filter((e) => e.id !== id);
    d.shifts = d.shifts.filter((s) => s.employeeId !== id);
    d.unavail = d.unavail.filter((u) => u.employeeId !== id);
    lsWrite(d);
  },
  async upsertShift(shift) {
    const d = lsState();
    d.shifts = d.shifts.filter((s) => !(s.employeeId === shift.employeeId && s.date === shift.date));
    d.shifts.push({ ...shift, id: shift.id || newId() });
    lsWrite(d);
  },
  async deleteShift(employeeId, date) {
    const d = lsState();
    d.shifts = d.shifts.filter((s) => !(s.employeeId === employeeId && s.date === date));
    lsWrite(d);
  },
  async bulkUpsertShifts(shifts) {
    const d = lsState();
    shifts.forEach((shift) => {
      d.shifts = d.shifts.filter((s) => !(s.employeeId === shift.employeeId && s.date === shift.date));
      d.shifts.push({ ...shift, id: shift.id || newId() });
    });
    lsWrite(d);
  },
  async deleteShiftsForDates(dates) {
    const d = lsState();
    const set = new Set(dates);
    d.shifts = d.shifts.filter((s) => !set.has(s.date));
    lsWrite(d);
  },
  async setUnavail(employeeId, date, on) {
    const d = lsState();
    d.unavail = d.unavail.filter((u) => !(u.employeeId === employeeId && u.date === date));
    if (on) d.unavail.push({ id: newId(), employeeId, date });
    lsWrite(d);
  },
  async replaceShiftReqs(reqs) {
    const d = lsState();
    d.shiftReqs = reqs.map((r) => ({ ...r, id: r.id || newId() }));
    lsWrite(d);
  },
  async replaceAll(data) {
    lsWrite({
      employees: data.employees || [],
      shifts: data.shifts || [],
      unavail: data.unavail || [],
      shiftReqs: (data.shiftReqs && data.shiftReqs.length ? data.shiftReqs : defaultShiftReqs()),
    });
  },
};

/* =========================================================================
   SUPABASE BACKEND
   ========================================================================= */
async function seedIfEmpty() {
  const { data: emps, error } = await supabase.from('employees').select('id').limit(1);
  if (error) throw error;
  if (!emps || emps.length === 0) {
    await supabase.from('employees').insert(defaultEmployees().map(empToRow));
    await supabase.from('shift_requirements').insert(defaultShiftReqs().map(reqToRow));
  }
}

const supabaseBackend = {
  async load() {
    await seedIfEmpty();
    const [emps, shifts, unavail, reqs] = await Promise.all([
      supabase.from('employees').select('*'),
      supabase.from('shifts').select('*'),
      supabase.from('unavailability').select('*'),
      supabase.from('shift_requirements').select('*'),
    ]);
    for (const r of [emps, shifts, unavail, reqs]) if (r.error) throw r.error;
    let shiftReqs = (reqs.data || []).map(reqFromRow);
    if (!shiftReqs.length) {
      const seeded = defaultShiftReqs();
      await supabase.from('shift_requirements').insert(seeded.map(reqToRow));
      shiftReqs = seeded;
    }
    return {
      employees: (emps.data || []).map(empFromRow),
      shifts: (shifts.data || []).map(shiftFromRow),
      unavail: (unavail.data || []).map((r) => ({ id: r.id, employeeId: r.employee_id, date: r.date })),
      shiftReqs,
    };
  },
  async upsertEmployee(emp) {
    const { error } = await supabase.from('employees').upsert(empToRow(emp));
    if (error) throw error;
  },
  async deleteEmployee(id) {
    await supabase.from('shifts').delete().eq('employee_id', id);
    await supabase.from('unavailability').delete().eq('employee_id', id);
    const { error } = await supabase.from('employees').delete().eq('id', id);
    if (error) throw error;
  },
  async upsertShift(shift) {
    const { error } = await supabase.from('shifts').upsert(shiftToRow(shift), { onConflict: 'employee_id,date' });
    if (error) throw error;
  },
  async deleteShift(employeeId, date) {
    const { error } = await supabase.from('shifts').delete().eq('employee_id', employeeId).eq('date', date);
    if (error) throw error;
  },
  async bulkUpsertShifts(shifts) {
    if (!shifts.length) return;
    const { error } = await supabase.from('shifts').upsert(shifts.map(shiftToRow), { onConflict: 'employee_id,date' });
    if (error) throw error;
  },
  async deleteShiftsForDates(dates) {
    if (!dates.length) return;
    const { error } = await supabase.from('shifts').delete().in('date', dates);
    if (error) throw error;
  },
  async setUnavail(employeeId, date, on) {
    if (on) {
      const { error } = await supabase.from('unavailability').upsert({ id: newId(), employee_id: employeeId, date }, { onConflict: 'employee_id,date' });
      if (error) throw error;
    } else {
      const { error } = await supabase.from('unavailability').delete().eq('employee_id', employeeId).eq('date', date);
      if (error) throw error;
    }
  },
  async replaceShiftReqs(reqs) {
    await supabase.from('shift_requirements').delete().neq('id', '');
    if (reqs.length) {
      const { error } = await supabase.from('shift_requirements').insert(reqs.map(reqToRow));
      if (error) throw error;
    }
  },
  async replaceAll(data) {
    // Wipe every table, then load the imported rows.
    await supabase.from('shifts').delete().neq('id', '');
    await supabase.from('unavailability').delete().neq('id', '');
    await supabase.from('shift_requirements').delete().neq('id', '');
    await supabase.from('employees').delete().neq('id', '');
    if (data.employees && data.employees.length) {
      const { error } = await supabase.from('employees').insert(data.employees.map(empToRow));
      if (error) throw error;
    }
    if (data.shifts && data.shifts.length) {
      const { error } = await supabase.from('shifts').insert(data.shifts.map(shiftToRow));
      if (error) throw error;
    }
    if (data.unavail && data.unavail.length) {
      const rows = data.unavail.map((u) => ({ id: u.id || newId(), employee_id: u.employeeId, date: u.date }));
      const { error } = await supabase.from('unavailability').insert(rows);
      if (error) throw error;
    }
    const reqs = data.shiftReqs && data.shiftReqs.length ? data.shiftReqs : defaultShiftReqs();
    const { error: reqErr } = await supabase.from('shift_requirements').insert(reqs.map(reqToRow));
    if (reqErr) throw reqErr;
  },
};

export const store = hasSupabase ? supabaseBackend : localBackend;
