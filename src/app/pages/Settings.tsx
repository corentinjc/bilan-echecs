// Réglages : profondeur d'analyse, notation, thème, option Claude, seuils des enseignements, sauvegarde.
import { useState, type ChangeEvent, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, useApp, type Settings } from '../store';
import { MODES, engineSettings, type Mode } from '../../lib/engine/settings';
import type { Notation } from '../../lib/notation';
import { db } from '../../lib/db';
import { exportAll, importAll } from '../../lib/backup';
import { PageTitle } from '../components/NavIcon';
import { LLM_MODEL, LLM_PRICE } from '../../lib/explain/llm';

type NumKey = 'insightMinN' | 'insightMinGap' | 'pressureRatio' | 'winningThreshold';
const NUMS: { key: NumKey; label: string; min: number; max: number; step: number; help: string }[] = [
  { key: 'insightMinN', label: 'Effectif minimal', min: 5, max: 200, step: 1, help: 'Nombre de parties (ou de coups) en dessous duquel aucun enseignement n\'est affiché.' },
  { key: 'insightMinGap', label: 'Écart minimal (points de %)', min: 1, max: 50, step: 1, help: 'Écart de score en dessous duquel une différence n\'est pas signalée.' },
  { key: 'pressureRatio', label: 'Seuil « sous pression » (part du temps initial)', min: 0.01, max: 0.5, step: 0.01, help: 'Pendule sous cette fraction du temps initial.' },
  { key: 'winningThreshold', label: 'Position gagnante (chances de gain, %)', min: 55, max: 95, step: 1, help: 'Au-delà, la position compte comme « gagnante » pour le taux de conversion.' },
];

function NumField({ f, value, onSave }: { f: (typeof NUMS)[number]; value: number; onSave: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const v = Number(text.replace(',', '.'));
  const valid = text.trim() !== '' && Number.isFinite(v) && v >= f.min && v <= f.max && (f.step !== 1 || Number.isInteger(v));
  const id = `set-${f.key}`;
  return (
    <div className="stack-xs">
      <label htmlFor={id}>{f.label}</label>
      <input id={id} className="input num" inputMode="decimal" value={text} aria-invalid={!valid} aria-describedby={`${id}-help`}
        onChange={(e) => setText(e.target.value)} onBlur={() => { if (valid && v !== value) onSave(v); }} />
      <p id={`${id}-help`} className={`tiny ${valid ? 'dim' : 'error'}`}>{valid ? f.help : `Valeur attendue entre ${f.min} et ${f.max}.`} Défaut : {DEFAULT_SETTINGS[f.key]}.</p>
    </div>
  );
}

function Backup() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const doExport = async () => {
    setBusy(true);
    try {
      const blob = new Blob([await exportAll(db)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `bilan-echecs-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setMsg({ ok: true, text: 'Export prêt.' });
    } catch (e) { setMsg({ ok: false, text: `Export impossible : ${String(e)}` }); }
    setBusy(false);
  };
  const doImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 300 * 1024 * 1024) { setMsg({ ok: false, text: 'Fichier trop volumineux (300 Mo au plus).' }); return; }
    setBusy(true);
    const r = await importAll(db, await file.text(), DEFAULT_SETTINGS).catch((err: unknown) => ({ ok: false as const, error: String(err) }));
    setMsg(r.ok ? { ok: true, text: `Import terminé : ${Object.entries(r.counts).map(([t, c]) => `${c} ${t}`).join(', ') || 'rien à importer'}.` } : { ok: false, text: `Import refusé : ${r.error}.` });
    setBusy(false);
  };
  return (
    <fieldset className="card pad stack-s">
      <legend className="h3">Sauvegarde</legend>
      <p className="small dim">Toutes les données restent dans ce navigateur. L'export produit un fichier JSON (parties, analyses, explications, réglages, entraînement) ; l'import le fusionne avec les données présentes sans rien effacer.</p>
      <div className="row gap wrap">
        <button type="button" className="btn" disabled={busy} onClick={() => void doExport()}>Exporter (JSON)</button>
        <label className="btn" aria-disabled={busy}>
          Importer…
          <input type="file" accept="application/json,.json" className="sr-only" disabled={busy} onChange={(e) => void doImport(e)} />
        </label>
      </div>
      {msg && <p className={`small ${msg.ok ? '' : 'error'}`} role="status">{msg.text}</p>}
    </fieldset>
  );
}

export function SettingsPage({ extra }: { extra?: ReactNode }) {
  const { settings, update } = useApp();
  const lowEnd = engineSettings('rapide').depth !== MODES.rapide.depth;
  return (
    <div className="stack narrow">
      <PageTitle icon="settings">Réglages</PageTitle>
      <fieldset className="card pad stack-s">
        <legend className="h3">Analyse</legend>
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <label key={m} className="radio">
            <input type="radio" name="mode" checked={settings.mode === m} onChange={() => void update({ mode: m })} />
            <span>{MODES[m].label}{m === 'rapide' && lowEnd ? ' — profondeur 10 sur cet appareil' : ''}</span>
          </label>
        ))}
        <p className="small dim">Changer de profondeur ne recalcule rien automatiquement : les parties déjà analysées sont signalées « anciens réglages » et peuvent être relancées une à une ou par lot.</p>
      </fieldset>
      <fieldset className="card pad stack-s">
        <legend className="h3">Notation</legend>
        {([['fr', 'Française (R D T F C) : Cf3, Dxd5'], ['en', 'Anglaise (K Q R B N) : Nf3, Qxd5']] as [Notation, string][]).map(([v, l]) => (
          <label key={v} className="radio"><input type="radio" name="notation" checked={settings.notation === v} onChange={() => void update({ notation: v })} /><span>{l}</span></label>
        ))}
      </fieldset>
      <fieldset className="card pad stack-s">
        <legend className="h3">Thème</legend>
        {([['dark', 'Sombre'], ['light', 'Clair']] as const).map(([v, l]) => (
          <label key={v} className="radio"><input type="radio" name="theme" checked={settings.theme === v} onChange={() => void update({ theme: v })} /><span>{l}</span></label>
        ))}
      </fieldset>
      <fieldset className="card pad stack-s">
        <legend className="h3">Explications par Claude (option)</legend>
        <label className="radio">
          <input type="checkbox" checked={settings.llm} onChange={(e) => void update({ llm: e.target.checked })} />
          <span>Reformuler les explications des coups clés avec Claude</span>
        </label>
        <p className="small dim">
          Désactivé par défaut ; le site reste complet sans. Seuls les faits calculés, la position (FEN) et les lignes du moteur sont envoyés,
          via la fonction serveur du site, au modèle <span className="mono">{LLM_MODEL}</span> ({LLM_PRICE.inputPerM} $ par million de jetons en entrée,
          {' '}{LLM_PRICE.outputPerM} $ en sortie). Tout texte qui cite un coup, une case ou une pièce absents de ces données est rejeté et remplacé
          par le texte généré par règles. Chaque explication est mise en cache dans ce navigateur ; le coût s'affiche sur chaque partie.
        </p>
      </fieldset>
      <fieldset className="card pad stack-s">
        <legend className="h3">Seuils des enseignements</legend>
        <div className="grid-2">
          {NUMS.map((f) => <NumField key={`${f.key}-${settings[f.key]}`} f={f} value={settings[f.key]} onSave={(v) => void update({ [f.key]: v } as Partial<Settings>)} />)}
        </div>
      </fieldset>
      <Backup />
      {extra}
    </div>
  );
}
