// Filtres combinables (période, cadence, couleur, classée), partagés par la liste et les statistiques.
import { useState, type ReactNode } from 'react';
import { DEFAULT_FILTERS, FILTER_LABELS, type Filters } from '../../lib/stats/filters';

export function FilterBar({ value, onChange, children }: { value: Filters; onChange: (f: Filters) => void; children?: ReactNode }) {
  const keys = Object.keys(FILTER_LABELS) as (keyof Filters)[];
  return (
    <div className="filters" role="group" aria-label="Filtres">
      {keys.map((k) => (
        <label key={k} className="filter">
          <span className="sr-only">{k === 'period' ? 'Période' : k === 'timeClass' ? 'Cadence' : k === 'color' ? 'Couleur' : 'Classement'}</span>
          <select className="input" value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value } as Filters)}>
            {Object.entries(FILTER_LABELS[k]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      ))}
      {children}
    </div>
  );
}

/** Filtres mémorisés localement (confort par appareil). */
export function useFilters(): [Filters, (f: Filters) => void] {
  const [f, setF] = useState<Filters>(() => {
    try { return { ...DEFAULT_FILTERS, ...JSON.parse(localStorage.getItem('filters') ?? '{}') }; } catch { return DEFAULT_FILTERS; }
  });
  return [f, (n) => { setF(n); try { localStorage.setItem('filters', JSON.stringify(n)); } catch { /* stockage indisponible */ } }];
}
