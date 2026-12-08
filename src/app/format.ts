// Mise en forme pour l'affichage (français).
import { Chess, type Move } from 'chess.js';
import type { Game } from '../lib/chesscom/parse';

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDate = (sec: number) => dateFmt.format(new Date(sec * 1000));

export function fmtDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, '0')} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

export function fmtClock(ms: number | null): string {
  if (ms === null) return '—';
  const t = ms / 1000, h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const ss = t < 20 ? s.toFixed(1).padStart(4, '0').replace('.', ',') : String(Math.floor(s)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Évaluation du point de vue des Blancs : « +1,2 », « −0,4 », « #3 », « −#2 ». */
export function fmtEval(e: { cp: number | null; mate: number | null } | null): string {
  if (!e) return '—';
  if (e.mate !== null) return e.mate === 0 ? '#' : `${e.mate > 0 ? '' : '−'}#${Math.abs(e.mate)}`;
  const v = (e.cp ?? 0) / 100;
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')}`;
}

export const fmtPct = (x: number | null, digits = 1) => (x === null ? '—' : `${x.toFixed(digits).replace('.', ',')} %`);

export const TIME_CLASS_LABEL: Record<string, string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapide', daily: 'Correspondance' };

export function fmtTimeControl(g: Pick<Game, 'baseSec' | 'incSec' | 'timeControl'>): string {
  if (g.baseSec === null) { const d = /^1\/(\d+)$/.exec(g.timeControl); return d ? `${Math.round(Number(d[1]) / 86400)} j/coup` : g.timeControl; }
  const base = g.baseSec >= 60 ? `${g.baseSec / 60} min` : `${g.baseSec} s`;
  return g.incSec ? `${base} + ${g.incSec} s` : base;
}

export const END_REASON_LABEL: Record<string, string> = {
  checkmated: 'mat', resigned: 'abandon', timeout: 'temps', abandoned: 'déconnexion', agreed: 'accord',
  repetition: 'répétition', stalemate: 'pat', insufficient: 'matériel insuffisant', '50move': 'règle des 50 coups',
  timevsinsufficient: 'temps contre matériel insuffisant', aborted: 'annulée', kingofthehill: 'roi au centre',
  threecheck: 'trois échecs', bughousepartnerlose: 'partenaire', lose: 'défaite',
};
export const OUTCOME_LABEL = { win: 'Victoire', draw: 'Nulle', loss: 'Défaite', aborted: 'Annulée' } as const;

export const opponent = (g: Game) => (g.myColor === 'w' ? g.black : g.white);
export const me = (g: Game) => (g.myColor === 'w' ? g.white : g.black);

/** Rejoue une ligne SAN (anglaise) depuis une FEN ; s'arrête au premier coup illégal. */
export function playSan(fen: string, sans: string[]): Move[] {
  const c = new Chess(fen);
  const out: Move[] = [];
  for (const s of sans) { try { out.push(c.move(s)); } catch { break; } }
  return out;
}
