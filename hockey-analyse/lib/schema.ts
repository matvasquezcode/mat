import { z } from "zod";

/** Ce que l'utilisateur dit sur le clip avant l'analyse. */
export const ContexteSchema = z.object({
  position: z.enum(["attaquant", "defenseur", "gardien"]),
  identification: z.string().min(1).max(200),
  niveau: z.string().min(1).max(60),
  focus: z.string().max(500).default(""),
});
export type Contexte = z.infer<typeof ContexteSchema>;

/** Une image extraite du clip, en JPEG base64 (sans le préfixe data:). */
export const ImageSchema = z.object({
  t: z.number().min(0),
  data: z.string().min(100),
});

export const RequeteAnalyseSchema = z.object({
  contexte: ContexteSchema,
  images: z.array(ImageSchema).min(2).max(40),
  demo: z.boolean().optional(),
});
export type RequeteAnalyse = z.infer<typeof RequeteAnalyseSchema>;

const Categorie = z.enum([
  "decision",
  "positionnement",
  "patinage",
  "maniement",
  "jeu_defensif",
]);

const Verdict = z.enum(["bon", "a_corriger", "neutre"]);

/** Dessin proposé par l'IA, coordonnées normalisées 0–1 sur l'image. */
const AnnotationIA = z.object({
  type: z.enum(["fleche", "cercle"]),
  x1: z.number(),
  y1: z.number(),
  x2: z.number(),
  y2: z.number(),
});

/** Réponse structurée renvoyée par Claude. */
export const AnalyseSchema = z.object({
  resume: z.string(),
  joueur_suivi: z.string(),
  notes: z.object({
    decision: z.number(),
    positionnement: z.number(),
    patinage: z.number(),
    maniement: z.number(),
  }),
  moments: z.array(
    z.object({
      temps: z.number(),
      categorie: Categorie,
      verdict: Verdict,
      titre: z.string(),
      observation: z.string(),
      meilleure_option: z.string(),
      annotation: AnnotationIA.nullable(),
    }),
  ),
  forces: z.array(z.string()),
  priorites: z.array(
    z.object({
      titre: z.string(),
      pourquoi: z.string(),
      exercice: z.string(),
    }),
  ),
  comparaison_pro: z.array(
    z.object({
      aspect: z.string(),
      standard_pro: z.string(),
      ecart: z.string(),
      conseil: z.string(),
    }),
  ),
  limites: z.string(),
});
export type Analyse = z.infer<typeof AnalyseSchema>;
export type Moment = Analyse["moments"][number];

export type ReponseAnalyse =
  | { ok: true; analyse: Analyse; demo: boolean }
  | { ok: false; erreur: string };

export const LIBELLES_CATEGORIE: Record<Moment["categorie"], string> = {
  decision: "Prise de décision",
  positionnement: "Positionnement",
  patinage: "Patinage",
  maniement: "Maniement de rondelle",
  jeu_defensif: "Jeu défensif",
};

export const LIBELLES_VERDICT: Record<Moment["verdict"], string> = {
  bon: "Bon jeu",
  a_corriger: "À corriger",
  neutre: "Neutre",
};
