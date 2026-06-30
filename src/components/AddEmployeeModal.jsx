import { useState } from 'react';
import { useData } from '../DataContext.jsx';
import { COLORS } from '../lib/constants.js';

export default function AddEmployeeModal({ onClose }) {
  const { employees, addEmployee } = useData();
  const [name, setName] = useState('');
  const [hoursMax, setHoursMax] = useState(35);

  const save = () => {
    const n = name.trim();
    if (!n) return;
    addEmployee({ name: n, color: COLORS[employees.length % COLORS.length], hoursMin: 0, hoursMax, dispo: [1, 2, 3, 4, 5] });
    onClose();
  };

  return (
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <h2>Ajouter un employé</h2>
        <div className="form-group">
          <label>Prénom et nom</label>
          <input type="text" placeholder="Ex: Marie Tremblay" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div className="form-group">
          <label>Heures max souhaitées / semaine</label>
          <div className="range-wrap">
            <input type="range" min="0" max="44" step="1" value={hoursMax} onChange={(e) => setHoursMax(parseInt(e.target.value))} />
            <span className="range-val">{hoursMax}h</span>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={save}><i className="ti ti-plus" /> Ajouter</button>
        </div>
      </div>
    </div>
  );
}
