// Réglages : profondeur d'analyse, notation, thème.
import { useApp } from '../store';
import { MODES, engineSettings, type Mode } from '../../lib/engine/settings';
import type { Notation } from '../../lib/notation';
import type { ReactNode } from 'react';

export function SettingsPage({ extra }: { extra?: ReactNode }) {
  const { settings, update } = useApp();
  const lowEnd = engineSettings('rapide').depth !== MODES.rapide.depth;
  return (
    <div className="stack narrow">
      <h1 className="h2">Réglages</h1>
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
      {extra}
    </div>
  );
}
