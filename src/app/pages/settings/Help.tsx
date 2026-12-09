// Aide des Réglages : mode d'emploi, définitions des statistiques et limites, regroupés ici pour alléger les pages.
import type { ReactNode } from 'react';
import type { Settings } from '../../store';

function Topic({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="help-topic">
      <summary>{title}</summary>
      <div className="prose stack-s small">{children}</div>
    </details>
  );
}

export function Help({ settings: s }: { settings: Settings }) {
  const ratio = `${Math.round(s.pressureRatio * 100)} %`;
  return (
    <section className="card pad stack-s" aria-labelledby="help-title">
      <h2 id="help-title" className="h3">Aide</h2>
      <div className="help">
        <Topic title="Premiers pas">
          <ol>
            <li>Saisissez votre pseudo Chess.com sur la page Parties, puis « Synchroniser ». Les parties publiques sont lues par l'API publique de Chess.com ; aucune connexion à votre compte.</li>
            <li>« Analyser » lance Stockfish dans votre navigateur, partie par partie ou par lot. La file peut être mise en pause : elle reprend au même coup.</li>
            <li>Ouvrez une partie pour sa revue, puis consultez Statistiques et Entraînement.</li>
          </ol>
          <p>Tout reste dans ce navigateur ; la sauvegarde permet de le copier ailleurs.</p>
        </Topic>

        <Topic title="Revue d'une partie">
          <ul>
            <li>Flèche verte : meilleur coup. Flèche rouge : menace adverse (« Montrer la menace »).</li>
            <li>« Meilleur coup » joue le coup du moteur à la place du vôtre, sans la suite, et reste actif quand vous passez aux coups suivants ; « Revenir au coup joué » (ou Échap) le désactive. « Plus de détails » déplie les chances de gain, les faits, la suite du meilleur coup et la réfutation.</li>
            <li>« Coups clés » limite la navigation aux gaffes, erreurs, manqués, brillants et excellents coups. « Point de vue » passe au camp adverse.</li>
            <li>« Réessayer » rejoue un coup raté : l'essai est jugé avec les mêmes seuils que la classification ; la perte se compte en points de probabilité de gain. Jusqu'à trois indices.</li>
            <li>« Explorer » : jouez pour les deux camps depuis la position affichée, avec l'évaluation en direct. Rien n'est enregistré.</li>
            <li>Clavier : flèches gauche et droite (coup par coup), haut et bas (début, fin), F (retourner l'échiquier), Échap (fermer).</li>
          </ul>
        </Topic>

        <Topic title="Analyse et précision">
          <ul>
            <li>Chaque position est évaluée par Stockfish 19 (WebAssembly, un fil) avec les trois meilleures lignes (MultiPV 3), à profondeur fixe.</li>
            <li>L'évaluation devient une probabilité de gain (formule publiée par Lichess, scalachess) ; la perte causée par un coup donne sa catégorie. La précision vient de la perte moyenne par coup, avec une formule ajustée pour s'approcher des chiffres de Chess.com (écart moyen d'environ 4 points).</li>
            <li>Les explications sont produites par des règles à partir de faits calculés (matériel, menaces, motifs tactiques, lignes moteur).</li>
            <li>Changer de profondeur ne recalcule rien : les parties déjà analysées sont marquées « anciens réglages » et se relancent une à une ou par lot.</li>
            <li>La précision publiée par Chess.com, quand l'API la fournit, est affichée à part : ce n'est pas la nôtre.</li>
          </ul>
        </Topic>

        <Topic title="Lire les statistiques">
          <ul>
            <li>Carré : toutes les parties filtrées. Losange : seulement les parties analysées. Le nombre indique l'effectif.</li>
            <li>Score = (victoires + nulles ÷ 2) ÷ parties. « faible n » : moins de {s.insightMinN} parties.</li>
            <li>Classement : celui de Chess.com après la dernière partie classée de la période ; la variation part du classement d'avant la première. Le classement ne suit que le filtre de période.</li>
            <li>L'API donne les classements après la partie : l'écart d'avant est estimé à quelques points près.</li>
            <li>Ouvertures « à travailler » : au moins {s.insightMinN} parties et un score inférieur d'au moins {s.insightMinGap} points à votre score avec cette couleur. Noms et codes ECO fournis par Chess.com.</li>
            <li>Erreurs = erreurs, gaffes et manqués. Taux = erreurs ÷ vos coups de la phase.</li>
            <li>Motifs : déduits des faits calculés (pièce en prise, fourchette subie, mat manqué…) ; une erreur peut en avoir plusieurs.</li>
            <li>« Sous pression » : pendule sous {ratio} du temps initial. Parties sans pendule exclues.</li>
            <li>« Gagnante » : probabilité de gain d'au moins {s.winningThreshold} % à un moment de la partie.</li>
            <li>Position problématique : même position où vous avez commis une erreur dans au moins deux parties.</li>
            <li>Enseignements : affichés seulement si l'effectif, l'écart et l'intervalle de confiance à 95 % (Wilson) le justifient.</li>
          </ul>
        </Topic>

        <Topic title="Par niveau (données Lichess)">
          <ul>
            <li>Ces chiffres ne portent pas sur vos parties : ils viennent d'un échantillon de la base ouverte Lichess (CC0).</li>
            <li>Tranche = moyenne des classements Lichess des deux joueurs, sans conversion vers Chess.com (systèmes et populations différents).</li>
            <li>Résultats du point de vue des Blancs. Défenses : familles dont le nom contient « Defense » ; les autres restent avec les ouvertures.</li>
            <li>Le tri par taux de victoire (Blancs pour les ouvertures et les coups, Noirs pour les défenses) porte sur les lignes les plus jouées : 50 familles, 80 variantes, 8 premiers coups, 20 débuts. Celles de moins de 200 parties passent en fin de liste.</li>
            <li>Carte « Selon le niveau » : Popularité = part des parties de la tranche ; Score des Blancs = victoire 1, nulle ½. Case vide : hors des plus jouées.</li>
          </ul>
        </Topic>

        <Topic title="Entraînement">
          <p>Chaque erreur, gaffe ou manqué d'une partie analysée devient une position à rejouer. Réussie, elle revient dans 1 jour, puis 3, puis à intervalles croissants ; manquée, dans 10 minutes. Une réussite avec la solution affichée compte comme un échec.</p>
        </Topic>

        <Topic title="Explications par IA">
          <p>
            Facultatif. Choisissez un fournisseur dans Réglages (Anthropic, OpenAI, Gemini, Mistral, OpenRouter, Groq, un
            modèle local avec Ollama ou LM Studio, ou tout service compatible OpenAI), collez votre clé, puis touchez
            « Expliquer avec l'IA » sur un coup. Chaque demande est facturée par votre fournisseur, sur votre compte.
          </p>
          <p>
            La clé reste dans ce navigateur et la demande part directement chez le fournisseur : le site ne la voit
            jamais et ne l'exporte pas. Seuls la position (FEN), le coup, les faits calculés et les lignes du moteur sont
            envoyés ; ni pseudo, ni historique. Un texte qui cite un coup, une case ou une pièce absents de ces données
            est rejeté et remplacé par le texte par règles. Les réponses acceptées sont gardées dans ce navigateur.
          </p>
          <p>
            Modèle local : autorisez l'origine du site (Ollama : variable <span className="mono">OLLAMA_ORIGINS</span> ;
            LM Studio : option CORS du serveur). Certains services refusent les appels depuis un navigateur : un message
            l'indique.
          </p>
        </Topic>

        <Topic title="Limites">
          <ul>
            <li>Profondeur limitée (12 à 16) : sur des positions très tactiques, un coup peut être mal classé.</li>
            <li>« Brillant » et « Excellent » reposent sur des règles approximatives et restent rares.</li>
            <li>Les variantes (Chess960…) ne sont pas analysées ; les parties annulées sont exclues des statistiques.</li>
            <li>Vider les données du site efface les analyses. Hors ligne, les analyses restent consultables ; la synchronisation et les explications par IA (sauf modèle local) demandent une connexion.</li>
            <li>Les chances de gain ne tiennent pas compte du classement des joueurs : aucune source publiée et réutilisable n'a été trouvée pour cela.</li>
          </ul>
        </Topic>
      </div>
    </section>
  );
}
