// Bandeau d'un joueur au-dessus ou au-dessous de l'échiquier : avatar, pseudo, classement, pendule à ce coup.
import type { Game } from '../../../lib/chesscom/parse';
import type { Color } from '../../../lib/types';
import { fmtClock } from '../../format';

/** Temps restant d'un camp après le demi-coup `ply` (dernier relevé de ce camp), ou la cadence initiale. */
export function clockAt(game: Pick<Game, 'clocksMs' | 'baseSec' | 'initialFen'>, color: Color, ply: number): number | null {
  const blackFirst = game.initialFen?.split(' ')[1] === 'b';
  for (let i = Math.min(ply, game.clocksMs.length) - 1; i >= 0; i--) {
    const mover: Color = (i % 2 === 0) !== blackFirst ? 'w' : 'b';
    if (mover === color && game.clocksMs[i] != null) return game.clocksMs[i]!;
  }
  return game.baseSec === null ? null : game.baseSec * 1000;
}

export function Avatar({ color, me, size = 40 }: { color: Color; me?: boolean; size?: number }) {
  return (
    <span className={`avatar${me ? ' avatar-me' : ''}`} style={{ width: size, height: size }}>
      <img src={`/pieces/cburnett/${color}P.svg`} alt="" width={size * 0.8} height={size * 0.8} />
    </span>
  );
}

type Props = { game: Game; color: Color; ply: number; toMove: boolean };

export function PlayerBar({ game, color, ply, toMove }: Props) {
  const p = color === 'w' ? game.white : game.black;
  const clock = clockAt(game, color, ply);
  return (
    <div className="playerbar">
      <Avatar color={color} me={color === game.myColor} />
      <p className="playerbar-name">
        <span>{p.username}</span> <span className="dim num">({p.rating})</span>
        <span className="sr-only">, {color === 'w' ? 'Blancs' : 'Noirs'}</span>
      </p>
      {clock !== null && (
        <span className={`clock num${toMove ? ' clock-active' : ''}`} aria-label={`Pendule de ${p.username} : ${fmtClock(clock)}`}>
          {fmtClock(clock)}
        </span>
      )}
    </div>
  );
}
