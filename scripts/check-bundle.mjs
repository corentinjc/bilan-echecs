// Vérifie qu'aucune clé API ne s'est glissée dans le bundle client (le site n'en a aucune : chaque utilisateur saisit la sienne).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist';
const bad = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|css|json|map)$/.test(f)) {
      const s = readFileSync(p, 'utf8');
      if (s.includes('sk-ant')) bad.push(p);
    }
  }
};
walk(dir);
if (bad.length) {
  console.error('ÉCHEC : secret ou nom de variable trouvé dans', bad);
  process.exit(1);
}
console.log('check-bundle : aucune clé dans dist/');
