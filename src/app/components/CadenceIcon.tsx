// Icônes de cadence, dessinées pour ce projet : la forme porte le sens (balle, éclair, chronomètre, soleil),
// la couleur le renforce, comme les pastilles de cadence des pages de statistiques de Chess.com.
import { TIME_CLASS_LABEL } from '../format';

const COLOR: Record<string, string> = { bullet: '#e0a526', blitz: '#f7c631', rapid: '#81b64c', daily: '#f0913a' };

export function CadenceIcon({ timeClass, size = 24, labelled = false }: { timeClass: string; size?: number; labelled?: boolean }) {
  const fill = COLOR[timeClass] ?? '#97a0b0';
  const label = TIME_CLASS_LABEL[timeClass] ?? timeClass;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ flex: 'none' }} focusable="false"
      {...(labelled ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      {timeClass === 'bullet' && (
        <g transform="rotate(45 16 16)">
          <path d="M11.5 25V13.5C11.5 9 13.5 5 16 3c2.5 2 4.5 6 4.5 10.5V25z" fill={fill} />
          <rect x="10" y="24" width="12" height="5" rx="1.5" fill="#b07d14" />
        </g>
      )}
      {timeClass === 'blitz' && <path d="M19.5 2 6.5 18.5h8L11.5 30l14-17.5h-8.2z" fill={fill} />}
      {timeClass === 'rapid' && <>
        <rect x="13" y="2" width="6" height="4" rx="1.2" fill={fill} />
        <rect x="23.4" y="6.4" width="4" height="3" rx="1" transform="rotate(45 25.4 7.9)" fill={fill} />
        <circle cx="16" cy="18.5" r="11" fill={fill} />
        <circle cx="16" cy="18.5" r="7.6" fill="#fff" />
        <path d="M16 18.5V13" stroke={fill} strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="16" cy="18.5" r="1.8" fill={fill} />
      </>}
      {timeClass === 'daily' && <>
        <circle cx="16" cy="16" r="6.5" fill={fill} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <rect key={a} x="14.6" y="1.5" width="2.8" height="6" rx="1.4" fill={fill} transform={`rotate(${a} 16 16)`} />
        ))}
      </>}
      {!(timeClass in COLOR) && <circle cx="16" cy="16" r="11" fill={fill} />}
    </svg>
  );
}
