// Réglages › Explications par IA : l'utilisateur connecte sa propre clé, chez le fournisseur de son choix.
import { useState } from 'react';
import { clearAiConfig, saveAiConfig, useAiConfig } from '../../aiConfig';
import { PRESETS, callModel, checkBaseUrl, listModels, missing, presetOf, type AiConfig } from '../../../lib/explain/providers';

const EMPTY: AiConfig = { provider: 'anthropic', baseUrl: PRESETS[0]!.baseUrl, apiKey: '', model: PRESETS[0]!.model ?? '', remember: false };

export function AiSettings() {
  const saved = useAiConfig();
  const [d, setD] = useState<AiConfig>(saved ?? EMPTY);
  const [models, setModels] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const preset = presetOf(d.provider);
  const set = (p: Partial<AiConfig>) => { setD((x) => ({ ...x, ...p })); setMsg(null); };
  const pick = (id: string) => { const p = presetOf(id); setModels([]); set({ provider: p.id, baseUrl: p.baseUrl, model: p.model ?? '' }); };
  const run = async (f: () => Promise<string>) => {
    setBusy(true);
    try { setMsg({ ok: true, text: await f() }); } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) }); }
    setBusy(false);
  };
  const normalized = (): AiConfig => {
    const b = checkBaseUrl(d.baseUrl);
    return { ...d, baseUrl: b.ok ? b.url : d.baseUrl.trim(), apiKey: d.apiKey.trim(), model: d.model.trim() };
  };
  const save = () => {
    const c = normalized(), m = missing(c);
    if (m) { setMsg({ ok: false, text: `Impossible d'enregistrer : ${m}.` }); return; }
    saveAiConfig(c); setD(c);
    setMsg({ ok: true, text: c.remember ? 'Enregistré sur cet appareil.' : "Enregistré jusqu'à la fermeture de l'onglet." });
  };
  const test = () => run(async () => {
    const c = normalized(), m = missing(c);
    if (m) throw new Error(`Test impossible : ${m}.`);
    const r = await callModel(c, 'Tu réponds en un mot.', 'Réponds seulement : OK');
    return `Connexion réussie (réponse : « ${r.trim().slice(0, 40) || 'vide'} »).`;
  });
  const fetchModels = () => run(async () => {
    const b = checkBaseUrl(d.baseUrl);
    if (!b.ok) throw new Error(`Adresse : ${b.reason}.`);
    const list = await listModels({ ...d, baseUrl: b.url });
    setModels(list);
    return list.length ? `${list.length} modèles proposés dans le champ « Modèle ».` : 'Le fournisseur ne liste aucun modèle.';
  });
  const forget = () => { clearAiConfig(); setD(EMPTY); setModels([]); setMsg({ ok: true, text: 'Clé oubliée.' }); };

  return (
    <fieldset className="card pad stack-s">
      <legend className="h3">Explications par IA (votre clé)</legend>
      <p className="small dim">
        {saved && !missing(saved) ? <>Connecté : <strong>{presetOf(saved.provider).label}</strong> · <span className="mono">{saved.model}</span>. </> : 'Aucune IA connectée. '}
        La clé reste dans ce navigateur et part directement chez le fournisseur : jamais sur le serveur du site, jamais dans l'export.
      </p>
      <div className="stack-xs">
        <label htmlFor="ai-provider">Fournisseur</label>
        <select id="ai-provider" className="input" value={d.provider} onChange={(e) => pick(e.target.value)}>
          {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>
      {preset.local ? (
        <div className="stack-xs">
          <label htmlFor="ai-url">Adresse de l'API</label>
          <input id="ai-url" className="input mono" inputMode="url" spellCheck={false} autoComplete="off" placeholder="https://…/v1"
            value={d.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} />
        </div>
      ) : <p className="tiny dim">Adresse : <span className="mono">{preset.baseUrl}</span></p>}
      <div className="stack-xs">
        <label htmlFor="ai-key">Clé API{preset.local ? ' (si le service en demande une)' : ''}</label>
        <input id="ai-key" className="input mono" type="password" spellCheck={false} autoComplete="off" data-1p-ignore data-lpignore="true"
          value={d.apiKey} onChange={(e) => set({ apiKey: e.target.value })} />
      </div>
      <div className="stack-xs">
        <label htmlFor="ai-model">Modèle</label>
        <div className="row gap wrap">
          <input id="ai-model" className="input mono" list="ai-models" spellCheck={false} autoComplete="off" placeholder="nom du modèle"
            value={d.model} onChange={(e) => set({ model: e.target.value })} />
          <button type="button" className="btn btn-s" disabled={busy} onClick={() => void fetchModels()}>Lister les modèles</button>
        </div>
        <datalist id="ai-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
      </div>
      <label className="radio">
        <input type="checkbox" checked={d.remember} onChange={(e) => set({ remember: e.target.checked })} />
        <span>Garder la clé sur cet appareil (sinon, oubliée à la fermeture de l'onglet)</span>
      </label>
      <div className="row gap wrap">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Enregistrer</button>
        <button type="button" className="btn" disabled={busy} onClick={() => void test()}>Tester</button>
        {saved && <button type="button" className="btn btn-ghost" disabled={busy} onClick={forget}>Oublier la clé</button>}
      </div>
      {msg && <p className={`small ${msg.ok ? '' : 'error'}`} role="status">{msg.text}</p>}
      <p className="tiny dim">Conseil : une clé réservée à ce site, avec un plafond de dépense chez le fournisseur. Données envoyées : voir l'aide.</p>
    </fieldset>
  );
}
