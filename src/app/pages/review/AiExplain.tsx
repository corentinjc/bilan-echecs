// Carte d'explication : bouton « Expliquer avec l'IA » et note de source (IA connectée ou invitation à la connecter).
import type { ReactNode } from 'react';
import type { AiExplanation } from './useAiExplanation';

export function AiButton({ ai }: { ai: AiExplanation }) {
  if (ai.status === 'off' || ai.status === 'ok') return null;
  const loading = ai.status === 'loading';
  return (
    <button type="button" className="btn" disabled={loading} aria-busy={loading} onClick={ai.request}>
      {loading ? 'Explication en cours…' : ai.status === 'idle' ? "Expliquer avec l'IA" : "Redemander à l'IA"}
    </button>
  );
}

export function aiNote(ai: AiExplanation): ReactNode {
  switch (ai.status) {
    case 'off': return <><a href="#/reglages">Connectez votre clé API</a> pour demander une explication à une IA.</>;
    case 'ok': return `Rédigé par ${ai.label}, vérifié sur les données du moteur.`;
    case 'loading': return `Demande envoyée à ${ai.label}…`;
    case 'rejected': return `Réponse de l'IA rejetée (${ai.reason}) : texte par règles.`;
    case 'error': return `IA indisponible (${ai.message}) : texte par règles.`;
    default: return undefined;
  }
}
