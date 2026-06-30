import { useState } from 'react';
import { useData } from './DataContext.jsx';
import { weekLabel } from './lib/dates.js';
import MatrixTab from './components/MatrixTab.jsx';
import CalendarTab from './components/CalendarTab.jsx';
import GeneratorTab from './components/GeneratorTab.jsx';
import EmployeesTab from './components/EmployeesTab.jsx';
import ShiftModal from './components/ShiftModal.jsx';
import ProfileModal from './components/ProfileModal.jsx';
import AddEmployeeModal from './components/AddEmployeeModal.jsx';

const TABS = [
  { id: 'schedule', label: 'Horaires', icon: 'ti-table' },
  { id: 'calendar', label: 'Calendrier', icon: 'ti-calendar-week' },
  { id: 'generator', label: 'Générateur', icon: 'ti-sparkles' },
  { id: 'employees', label: 'Employés', icon: 'ti-users' },
];

export default function App() {
  const { employees, weekStart, changeWeek, loading, error, backendName } = useData();
  const [tab, setTab] = useState('schedule');
  const [shiftTarget, setShiftTarget] = useState(null);   // { empId, date }
  const [profileTarget, setProfileTarget] = useState(null); // empId
  const [addOpen, setAddOpen] = useState(false);

  const openShift = (empId, date) => setShiftTarget({ empId, date });
  const openProfile = (empId) => setProfileTarget(empId);
  const openAddEmp = () => setAddOpen(true);

  if (loading) {
    return <div className="container"><div className="header"><h1><i className="ti ti-calendar" /> Horaires — Boboule</h1></div><p style={{ color: 'var(--text-secondary)' }}>Chargement…</p></div>;
  }

  return (
    <div className="container">
      <div className="header">
        <div>
          <h1><i className="ti ti-calendar" /> Horaires — Boboule</h1>
          <div className="header-sub">
            Ouverture 12h–23h &nbsp;·&nbsp; {employees.length} employés
            {backendName === 'local' && <span style={{ marginLeft: 8, color: 'var(--amber-strong)' }} title="Configure Supabase pour le stockage cloud">· stockage local</span>}
            {backendName === 'supabase' && <span style={{ marginLeft: 8, color: 'var(--green-text)' }}>· cloud</span>}
          </div>
        </div>
        <div className="week-nav">
          <button onClick={() => changeWeek(-1)} title="Semaine précédente"><i className="ti ti-chevron-left" /></button>
          <span className="week-label">{weekLabel(weekStart)}</span>
          <button onClick={() => changeWeek(1)} title="Semaine suivante"><i className="ti ti-chevron-right" /></button>
        </div>
      </div>

      {error && (
        <div className="alert"><i className="ti ti-alert-triangle alert-icon" /><div className="alert-text">Erreur de stockage : {error}. L'app continue en mémoire.</div></div>
      )}

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={'tab' + (tab === t.id ? ' active' : '')} onClick={() => setTab(t.id)}>
            <i className={'ti ' + t.icon} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'schedule' && <MatrixTab openShift={openShift} openAddEmp={openAddEmp} />}
      {tab === 'calendar' && <CalendarTab openShift={openShift} />}
      {tab === 'generator' && <GeneratorTab />}
      {tab === 'employees' && <EmployeesTab openProfile={openProfile} openAddEmp={openAddEmp} />}

      {shiftTarget && <ShiftModal target={shiftTarget} onClose={() => setShiftTarget(null)} />}
      {profileTarget && <ProfileModal empId={profileTarget} onClose={() => setProfileTarget(null)} />}
      {addOpen && <AddEmployeeModal onClose={() => setAddOpen(false)} />}
    </div>
  );
}
