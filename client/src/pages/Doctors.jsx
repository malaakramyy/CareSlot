// The "Find a doctor" page: filters + doctor cards + pages
import { useState } from 'react';
import { useData } from '../api.js';
import { State, DoctorCard, Pager } from '../components.jsx';

export function Doctors({ specialty }) {
  // All filter values are kept in one object. "page" is the page number
  const [filters, setFilters] = useState({ specialty: specialty || '', page: 1 });
  // Remove empty filters and build the query text, for example: specialty=1&page=1
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== ''));
  const doctors = useData(`/doctors?${params}`); // The server does the filtering and the paging
  const specialties = useData('/specialties');
  // Returns a function that saves one filter. Any filter change goes back to page 1
  const set = (name) => (e) => setFilters({ ...filters, [name]: e.target.value, page: 1 });

  return (
    <>
      <h1>Find a doctor</h1>
      <div className="filters card">
        <label>Name<input value={filters.search || ''} maxLength="60" onChange={set('search')} /></label>
        <label>Specialty
          <select value={filters.specialty} onChange={set('specialty')}>
            <option value="">All</option>
            {specialties.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>City
          <select value={filters.city || ''} onChange={set('city')}>
            <option value="">All</option>
            {['Cairo', 'Giza', 'Alexandria', 'Mansoura'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Max fee
          <input type="number" min="0" step="50" value={filters.maxFee || ''} onChange={set('maxFee')} />
        </label>
        <label>Date<input type="date" value={filters.date || ''} onChange={set('date')} /></label>
      </div>
      <State {...doctors} />
      {doctors.data && (
        <>
          <p role="status">{doctors.data.total} doctors found</p>
          {doctors.data.total === 0 && <p className="card">No doctors match. Try removing a filter.</p>}
          <div className="doctors">{doctors.data.items.map((d) => <DoctorCard key={d.id} doctor={d} />)}</div>
          <Pager {...doctors.data} onChange={(page) => setFilters({ ...filters, page })} />
        </>
      )}
    </>
  );
}
