// Graphiques temporels (Recharts) : classement par cadence, précision par partie et moyenne glissante.
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RatingPoint } from '../../../lib/stats/games';
import type { AnalysedStats } from '../../../lib/stats/analysed';
import { fmtDate, TIME_CLASS_LABEL } from '../../format';

const axis = { stroke: 'var(--text-dim)', fontSize: 11, fontFamily: 'var(--font-mono)' };
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' }, labelStyle: { color: 'var(--text-dim)' } };
const shortDate = (t: number) => new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' }).format(new Date(t * 1000));

/** Cadence affichée : celle choisie si elle a des parties classées, sinon la plus jouée. */
export function ratingClasses(rating: Record<string, RatingPoint[]>, tc: string | null) {
  const classes = ['bullet', 'blitz', 'rapid', 'daily'].filter((c) => rating[c]?.length);
  const cur = tc && classes.includes(tc) ? tc : [...classes].sort((a, b) => rating[b]!.length - rating[a]!.length)[0] ?? null;
  return { classes, cur };
}

export function RatingChart({ rating, tc, onTc }: { rating: Record<string, RatingPoint[]>; tc: string | null; onTc: (tc: string) => void }) {
  const { classes, cur } = ratingClasses(rating, tc);
  if (!cur) return <p className="small dim">Aucune partie classée.</p>;
  const pts = rating[cur]!;
  const first = pts[0]!, last = pts[pts.length - 1]!;
  const min = Math.min(...pts.map((p) => p.rating)), max = Math.max(...pts.map((p) => p.rating));
  return (
    <div className="stack-s">
      <div className="row gap wrap" role="group" aria-label="Cadence">
        {classes.map((c) => (
          <button key={c} type="button" className="btn small" aria-pressed={c === cur} onClick={() => onTc(c)}>
            {TIME_CLASS_LABEL[c]} <span className="num dim">({rating[c]!.length})</span>
          </button>
        ))}
      </div>
      <p className="small num">
        {TIME_CLASS_LABEL[cur]} : de {first.rating} ({fmtDate(first.t)}) à {last.rating} ({fmtDate(last.t)}), minimum {min}, maximum {max}, n = {pts.length} parties classées.
      </p>
      <div className="chart" role="img" aria-label={`Courbe du classement en ${TIME_CLASS_LABEL[cur]} : de ${first.rating} à ${last.rating} sur ${pts.length} parties`}>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={pts} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} tickFormatter={shortDate} tick={axis} stroke="var(--border)" />
            <YAxis domain={['dataMin - 20', 'dataMax + 20']} tick={axis} stroke="var(--border)" allowDecimals={false} />
            <Tooltip {...tip} labelFormatter={(t) => fmtDate(Number(t))} formatter={(v) => [String(v), 'Classement']} />
            <Line type="monotone" dataKey="rating" stroke="var(--accent)" strokeWidth={2} dot={pts.length < 60} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function AccuracyChart({ a }: { a: AnalysedStats }) {
  const pts = a.accuracy;
  if (pts.length < 2) return <p className="small dim">Il faut au moins deux parties analysées pour tracer une tendance.</p>;
  const lastAvg = pts[pts.length - 1]!.avg10;
  return (
    <div className="stack-s">
      <p className="small num">
        Moyenne : {a.accuracyMean!.toFixed(1).replace('.', ',')} sur {pts.length} parties · moyenne des 10 dernières : {lastAvg.toFixed(1).replace('.', ',')}
      </p>
      <div className="chart" role="img" aria-label={`Précision par partie analysée, moyenne ${a.accuracyMean!.toFixed(1)}, moyenne des 10 dernières ${lastAvg.toFixed(1)}`}>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={pts} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} tickFormatter={shortDate} tick={axis} stroke="var(--border)" />
            <YAxis domain={[0, 100]} tick={axis} stroke="var(--border)" />
            <Tooltip {...tip} labelFormatter={(t) => fmtDate(Number(t))} formatter={(v, name) => [Number(v).toFixed(1), name === 'avg10' ? 'Moyenne glissante (10)' : 'Précision']} />
            <Line dataKey="accuracy" stroke="none" dot={{ r: 2.5, fill: 'var(--text-dim)', stroke: 'none' }} isAnimationActive={false} />
            <Line type="monotone" dataKey="avg10" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
