// Icônes du menu, dessinées pour ce projet : pleines, colorées, lisibles à 26 px.
import type { ReactNode } from 'react';

export type NavIconName = 'games' | 'stats' | 'levels' | 'training' | 'settings' | 'about';

export function NavIcon({ name, size = 26 }: { name: NavIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {name === 'games' && <>
        <rect x="4" y="5" width="24" height="22" rx="4" fill="#d5a47d" />
        <path d="M4 11h24M4 17h24M4 23h24" stroke="#8b6240" strokeWidth="2" />
        <rect x="8" y="6.5" width="6" height="3" rx="1" fill="#fff" />
      </>}
      {name === 'stats' && <>
        <rect x="4" y="17" width="6" height="11" rx="1.5" fill="#749bbf" />
        <rect x="13" y="10" width="6" height="18" rx="1.5" fill="#81b64c" />
        <rect x="22" y="4" width="6" height="24" rx="1.5" fill="#f7c631" />
      </>}
      {name === 'levels' && <>
        <path d="M3 28V21h8.5v-7H20V7h9v21z" fill="#a77bd0" />
        <path d="M3 21h8.5v-7H20V7h9" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" strokeLinejoin="round" />
      </>}
      {name === 'training' && <>
        <circle cx="16" cy="16" r="12" fill="#fa5a48" />
        <circle cx="16" cy="16" r="8" fill="#fff" />
        <circle cx="16" cy="16" r="4" fill="#fa5a48" />
      </>}
      {name === 'settings' && <>
        <path d="M16 3l3 3.5 4.5-1 1 4.5L29 12l-2 4 2 4-4.5 2-1 4.5-4.5-1L16 29l-3-3.5-4.5 1-1-4.5L3 20l2-4-2-4 4.5-2 1-4.5 4.5 1z" fill="#97a0b0" />
        <circle cx="16" cy="16" r="5" fill="var(--sidebar)" />
      </>}
      {name === 'about' && <>
        <circle cx="16" cy="16" r="12" fill="#26c2a3" />
        <rect x="14.2" y="14" width="3.6" height="9" rx="1.8" fill="#fff" />
        <circle cx="16" cy="10" r="2.2" fill="#fff" />
      </>}
    </svg>
  );
}

/** Titre de page à la manière des en-têtes de Chess.com : icône colorée de la rubrique, puis le titre. */
export function PageTitle({ icon, children }: { icon: NavIconName; children: ReactNode }) {
  return <h1 className="page-title"><NavIcon name={icon} size={32} />{children}</h1>;
}
