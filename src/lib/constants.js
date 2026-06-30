export const COLORS = ['#1D9E75','#534AB7','#D85A30','#185FA5','#BA7517','#993556','#3B6D11','#885050','#0F6E56','#3C3489','#993C1D','#0C447C','#854F0B','#72243E'];

export const DEFAULT_EMP_NAMES = ['Laurence Dzikonski-Monette','Bianca Prandini','Alexia Tessier','Angelis Abgo','Ashah Morales','Elsa Penouilh','Isabel Leduc','Myriam Desgagnés','Nahom Wolde','Rosalie Mcdougall','Shayne Tolog','Zoé Meka Gervais','Ève Desgagnes','xxx'];

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now());

export function defaultEmployees() {
  return DEFAULT_EMP_NAMES.map((name, i) => ({
    id: uid(),
    name,
    color: COLORS[i % COLORS.length],
    hoursMin: 0,
    hoursMax: 35,
    dispo: [1, 2, 3, 4, 5],
  }));
}

// Alexander's stated needs: 1 morning + 3 staggered evenings on weekdays, 2 full-day on weekends.
export function defaultShiftReqs() {
  const WK = [1, 2, 3, 4, 5], WE = [0, 6];
  return [
    { id: uid(), start: '12:00', end: '17:00', count: 1, days: [...WK] },
    { id: uid(), start: '17:00', end: '23:00', count: 1, days: [...WK] },
    { id: uid(), start: '18:00', end: '23:00', count: 1, days: [...WK] },
    { id: uid(), start: '19:00', end: '23:00', count: 1, days: [...WK] },
    { id: uid(), start: '12:00', end: '23:00', count: 2, days: [...WE] },
  ];
}

export const newId = uid;
