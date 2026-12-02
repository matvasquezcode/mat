import type { Analyse } from "./schema";

/**
 * Analyse d'exemple, renvoyée en mode démo (sans clé API).
 * Les temps sont recalés sur la durée réelle du clip pour que les marqueurs tombent dessus.
 */
export function analyseDemo(temps: number[]): Analyse {
  const pick = (ratio: number) => {
    const i = Math.min(temps.length - 1, Math.round(ratio * (temps.length - 1)));
    return temps[i] ?? 0;
  };

  return {
    resume:
      "Exemple de rapport (mode démo, aucune IA n'a regardé ce clip). Bonne lecture du jeu en zone neutre, mais le joueur arrive souvent un temps en retard sur les replis défensifs et garde la rondelle trop longtemps sous pression.",
    joueur_suivi: "Mode démo : le joueur n'a pas été repéré dans les images.",
    notes: { decision: 6, positionnement: 5, patinage: 7, maniement: 6 },
    moments: [
      {
        temps: pick(0.1),
        categorie: "positionnement",
        verdict: "bon",
        titre: "Bon soutien en sortie de zone",
        observation:
          "Le joueur se place en angle ouvert près de la bande, ce qui donne une option de passe sûre au défenseur.",
        meilleure_option:
          "C'est le bon réflexe. Pour aller plus loin : arriver en mouvement plutôt qu'arrêté, pour recevoir la passe avec de la vitesse.",
        annotation: { type: "cercle", x1: 0.3, y1: 0.55, x2: 0.36, y2: 0.55 },
      },
      {
        temps: pick(0.35),
        categorie: "decision",
        verdict: "a_corriger",
        titre: "Garde la rondelle une seconde de trop",
        observation:
          "Sous la pression d'un adversaire, il tente de contourner au lieu de jouer la passe au centre qui était libre.",
        meilleure_option:
          "Lever la tête avant la réception et viser le coéquipier au centre : la passe était disponible avant le contact.",
        annotation: { type: "fleche", x1: 0.42, y1: 0.6, x2: 0.62, y2: 0.42 },
      },
      {
        temps: pick(0.6),
        categorie: "patinage",
        verdict: "neutre",
        titre: "Transition correcte mais large",
        observation: "Le virage de repli se fait en arc large, ce qui coûte un peu de temps.",
        meilleure_option: "Pivot serré avec croisés pour revenir face au jeu plus vite.",
        annotation: null,
      },
      {
        temps: pick(0.85),
        categorie: "jeu_defensif",
        verdict: "a_corriger",
        titre: "Laisse l'enclave ouverte",
        observation:
          "En zone défensive, il suit la rondelle vers le coin et laisse un adversaire seul devant le filet.",
        meilleure_option:
          "Rester entre l'adversaire et le filet, bâton dans la ligne de passe, et laisser le coéquipier gérer le coin.",
        annotation: { type: "fleche", x1: 0.7, y1: 0.4, x2: 0.52, y2: 0.58 },
      },
    ],
    forces: [
      "Bonne vitesse en ligne droite",
      "Se rend disponible en sortie de zone",
    ],
    priorites: [
      {
        titre: "Décider avant de recevoir la rondelle",
        pourquoi: "La majorité des pertes viennent d'une décision prise trop tard.",
        exercice:
          "Passe et lecture : l'entraîneur lève 1 ou 2 doigts juste avant la passe, le joueur doit annoncer et exécuter l'option en une touche.",
      },
      {
        titre: "Protéger l'enclave en zone défensive",
        pourquoi: "Les chances de qualité contre viennent du devant du filet.",
        exercice:
          "2 contre 2 en zone basse où le défensif ne marque que s'il garde son joueur hors de l'enclave pendant 20 secondes.",
      },
    ],
    comparaison_pro: [
      {
        aspect: "Temps de décision avec la rondelle",
        standard_pro:
          "Un attaquant de la LNH sous pression joue la rondelle en moins d'une seconde, souvent en une touche, parce qu'il a regardé avant la réception.",
        ecart: "Ici, environ deux secondes de possession avant de choisir, avec la tête basse.",
        conseil: "Prendre l'habitude de balayer la glace du regard avant chaque réception.",
      },
      {
        aspect: "Placement défensif",
        standard_pro:
          "Les pros restent du côté intérieur (entre l'adversaire et le filet) et laissent la rondelle venir à eux.",
        ecart: "Le joueur est attiré par la rondelle et perd le côté intérieur.",
        conseil: "Penser « homme, filet, rondelle » dans cet ordre en zone défensive.",
      },
    ],
    limites:
      "Mode démo : ce rapport est un exemple fixe. Ajoute une clé API Anthropic pour une vraie analyse de ton clip.",
  };
}
