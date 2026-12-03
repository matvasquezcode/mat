# EdgeQC Analyse

Outil d'analyse vidéo de hockey par IA pour EdgeQC Media. On dépose un clip de match, on décrit le joueur à suivre, et l'IA (Claude) analyse sa prise de décision, son positionnement, son patinage et son maniement de rondelle. Elle indique quoi travailler, avec des exercices, et compare le joueur aux standards de la LNH.

## Fonctionnalités

- **Lecteur image par image** : ← → pour avancer d'une image, Maj + ← → pour dix, vitesses 0,1× à 1×, barre de temps.
- **Dessin sur la vidéo** : flèche, cercle, ligne, en quatre couleurs, sur l'image arrêtée. Chaque dessin reste attaché à son image.
- **Analyse IA** : l'outil extrait de 12 à 32 images du clip (ou d'une partie choisie avec « Début ici » / « Fin ici ») et les envoie à Claude avec la description du joueur.
- **Rapport** :
  - notes sur 10, ajustées au niveau du joueur ;
  - moments marqués sur la barre de temps (bleu = bon jeu, rouge = à corriger, jaune = neutre). Un clic sur un moment ouvre son image, avec la meilleure option dessinée en pointillé par l'IA ;
  - priorités de travail avec exercices ;
  - comparaison aux standards de la LNH ;
  - limites de l'analyse.
- **Mode démo** : sans clé API, l'outil renvoie un rapport d'exemple pour tester l'interface.

Le clip reste sur l'appareil de l'utilisateur. Seules les images extraites sont envoyées au serveur, puis à l'API Anthropic.

## Lancer en local

Il faut Node.js 20 ou plus récent.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Mets ta clé API Anthropic dans `.env.local` (`ANTHROPIC_API_KEY=...`). Sans clé, l'outil tourne en mode démo.

```bash
npm run dev
```

Ouvre ensuite http://localhost:3000.

## Organisation du code

| Fichier | Rôle |
|---|---|
| `components/VideoAnalyzer.tsx` | Page principale : dépôt du clip, formulaire, enchaînement de l'analyse |
| `components/FramePlayer.tsx` | Lecteur image par image, dessin, barre de temps avec marqueurs |
| `components/AnalysisPanel.tsx` | Affichage du rapport |
| `lib/frames.ts` | Extraction des images dans le navigateur |
| `app/api/analyze/route.ts` | Appel à Claude (sortie structurée) |
| `lib/prompt.ts` | Consignes données à l'IA |
| `lib/schema.ts` | Format des données échangées |
| `lib/demo.ts` | Rapport d'exemple du mode démo |

## Modèle et coût

L'analyse utilise Claude Opus 5.5 (`claude-opus-5-5`), avec un effort `high` et un repli automatique vers un autre modèle si une requête est refusée. Une analyse de 20 images coûte de l'ordre de quelques dizaines de cents et prend une à deux minutes.

## Prochaines étapes possibles

- Comptes et historique des analyses (Supabase : authentification, stockage des clips, base de données).
- Mise en ligne sur Vercel.
- Export du rapport en PDF ou en vidéo annotée.
- Comparaison avec un clip pro de référence fourni par l'utilisateur, si les droits sur les images le permettent.
