// Pastilles de fin de partie posées sur les rois, dans l'esprit de Chess.com (dessins propres à ce projet) :
// couronne pour le vainqueur, « # » pour le roi maté, « ½ » sur les deux rois en cas de pat.
export type ResultKind = 'win' | 'mated' | 'draw';

const LABEL: Record<ResultKind, string> = { win: 'Vainqueur', mated: 'Échec et mat', draw: 'Pat, nulle' };
const FILL: Record<ResultKind, string> = { win: 'var(--c-best)', mated: 'var(--c-blunder)', draw: 'var(--c-forced)' };

export function ResultIcon({ kind, size = 26 }: { kind: ResultKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={LABEL[kind]} style={{ flex: 'none' }}>
      <title>{LABEL[kind]}</title>
      <circle cx="16" cy="16" r="15" fill={FILL[kind]} />
      <circle cx="16" cy="16" r="15" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="1.2" />
      {kind === 'win'
        ? <path d="M8.5 21.5 7.5 12l5 3.6L16 9.5l3.5 6.1 5-3.6-1 9.5zM9 23.2h14v2H9z" fill="#ffffff" strokeLinejoin="round" />
        : <text x="16" y={kind === 'mated' ? 22 : 21.6} textAnchor="middle" fontSize={kind === 'mated' ? 17 : 15} fontWeight="900" fill="#ffffff"
            style={{ fontFamily: 'var(--font-sans)' }}>{kind === 'mated' ? '#' : '½'}</text>}
    </svg>
  );
}
