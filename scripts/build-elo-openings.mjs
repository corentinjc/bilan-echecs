// Construit public/data/openings-elo.json : fréquence et résultats des ouvertures par cadence et tranche d'Elo,
// à partir d'un échantillon de la base ouverte Lichess (https://database.lichess.org, licence CC0).
// Seul le début du fichier mensuel est téléchargé (curl -r) puis décompressé à la volée par zstd (le décompresseur
// de Node ne rend rien sur un flux tronqué) ; la fin tronquée est ignorée. Nécessite curl et zstd.
// Usage : node scripts/build-elo-openings.mjs [AAAA-MM] [Mo compressés, défaut 800]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const month = process.argv[2] ?? '2026-11';
const mb = Number(process.argv[3] ?? 800);
const url = `https://database.lichess.org/standard/lichess_db_standard_rated_${month}.pgn.zst`;

const SPEEDS = { Bullet: 'bullet', Blitz: 'blitz', Rapid: 'rapid' };
// Bornes de l'explorateur d'ouvertures de Lichess, avec trois tranches de plus sous 1000 (< 600, 600–799,
// 800–999) ; tranche = moyenne des deux classements.
const BRACKETS = [0, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500];
const bracketOf = (elo) => { let k = 0; for (let i = 0; i < BRACKETS.length; i++) if (elo >= BRACKETS[i]) k = i; return k; };
// Assez de familles et de variantes pour que la page garde de longues listes une fois ouvertures et défenses séparées.
const TOP = { families: 50, openings: 80, first: 8, two: 20 };

/** cellule[speed][bracket] = { n, w, d, b, families: Map, openings: Map, first: Map, two: Map } */
const cells = {};
const cell = (s, k) => ((cells[s] ??= {})[k] ??= { n: 0, w: 0, d: 0, b: 0, families: new Map(), openings: new Map(), first: new Map(), two: new Map() });
const bump = (m, key, r, extra) => {
  let x = m.get(key);
  if (!x) { x = { n: 0, w: 0, d: 0, b: 0, ...extra }; m.set(key, x); }
  x.n++; x[r]++;
};

let h = {}, games = 0, skipped = 0, firstDate = null, lastDate = null;
function finish(movesLine) {
  const speed = SPEEDS[/^Rated (\w+) /.exec(h.Event ?? '')?.[1]];
  const r = { '1-0': 'w', '1/2-1/2': 'd', '0-1': 'b' }[h.Result];
  const we = Number(h.WhiteElo), be = Number(h.BlackElo);
  if (!speed || !r || !we || !be || h.Termination === 'Abandoned' || !h.Opening || h.Opening === '?') { skipped++; h = {}; return; }
  const plies = movesLine.replace(/\{[^}]*\}/g, ' ').replace(/\d+\.+/g, ' ').trim().split(/\s+/).filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  if (plies.length < 2) { skipped++; h = {}; return; }
  const c = cell(speed, bracketOf((we + be) / 2));
  c.n++; c[r]++;
  bump(c.families, h.Opening.split(':')[0].trim(), r);
  bump(c.openings, h.Opening, r, { eco: h.ECO ?? '' });
  bump(c.first, plies[0], r);
  bump(c.two, `${plies[0]} ${plies[1]}`, r);
  const day = h.UTCDate?.replace(/\./g, '-');
  if (day) { if (!firstDate || day < firstDate) firstDate = day; if (!lastDate || day > lastDate) lastDate = day; }
  games++; h = {};
}

if (!/^\d{4}-\d{2}$/.test(month) || !(mb > 0)) throw new Error('Usage : node scripts/build-elo-openings.mjs AAAA-MM Mo');
const proc = spawn('sh', ['-c', `curl -sfL -r 0-${mb * 1024 * 1024 - 1} "${url}" | zstd -dc 2>/dev/null`]);
const unz = proc.stdout;
let rest = '', shown = 0;
const t0 = Date.now();
try {
  for await (const chunk of unz) {
    const lines = (rest + chunk.toString('utf8')).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      if (line.startsWith('[')) {
        const m = /^\[(\w+) "(.*)"\]$/.exec(line);
        if (m) h[m[1]] = m[2];
      } else if (line && h.Event) finish(line);
    }
    if (games - shown >= 250000) { shown = games; process.stdout.write(`\r${games} parties, ${Math.round((Date.now() - t0) / 1000)} s`); }
  }
} catch (e) {
  if (!games) throw e;
}
if (!games) throw new Error(`Aucune partie lue depuis ${url}`);
console.log(`\n${games} parties retenues, ${skipped} écartées (non classées, abandonnées, sans résultat ou sans nom d'ouverture)`);

const rows = (m, top, withEco) => [...m].sort((a, b) => b[1].n - a[1].n).slice(0, top)
  .map(([k, x]) => (withEco ? [k, x.eco, x.n, x.w, x.d, x.b] : [k, x.n, x.w, x.d, x.b]));
const out = {
  source: { url, license: 'CC0-1.0', month, from: firstDate, to: lastDate, games, compressedMb: mb },
  brackets: BRACKETS,
  speeds: Object.fromEntries(Object.values(SPEEDS).map((s) => [s, BRACKETS.map((_, k) => {
    const c = cells[s]?.[k];
    if (!c) return null;
    return { n: c.n, w: c.w, d: c.d, b: c.b, families: rows(c.families, TOP.families), openings: rows(c.openings, TOP.openings, true), first: rows(c.first, TOP.first), two: rows(c.two, TOP.two) };
  })])),
};
mkdirSync('public/data', { recursive: true });
writeFileSync('public/data/openings-elo.json', JSON.stringify(out));
console.log(`public/data/openings-elo.json écrit (${firstDate} → ${lastDate})`);
