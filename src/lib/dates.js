// Date helpers (ported verbatim from the original logic).
export const DAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
export const WDAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']; // position lundi..dimanche
export const WDAY_FULL = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const POS_TO_WDAY = [1, 2, 3, 4, 5, 6, 0]; // position -> getDay()

export function getMonday(d) {
  const dt = new Date(d);
  const day = dt.getDay();
  const diff = dt.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(dt.setDate(diff));
}

export function dateKey(d) {
  return d.toISOString().slice(0, 10);
}

export function getWeekDays(weekStart) {
  const mon = getMonday(weekStart);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(d.getDate() + i);
    return d;
  });
}

export function weekLabel(weekStart) {
  const days = getWeekDays(weekStart);
  const fmt = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short' });
  return 'Sem. du ' + fmt.format(days[0]) + ' au ' + fmt.format(days[6]);
}

export function initials(n) {
  return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
}
