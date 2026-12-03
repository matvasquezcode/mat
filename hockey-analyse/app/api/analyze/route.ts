import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { NextResponse } from "next/server";
import { analyseDemo } from "@/lib/demo";
import { PROMPT_SYSTEME, texteContexte } from "@/lib/prompt";
import {
  AnalyseSchema,
  RequeteAnalyseSchema,
  type ReponseAnalyse,
} from "@/lib/schema";

export const runtime = "nodejs";
// Une analyse de ~20 images peut prendre une à deux minutes.
export const maxDuration = 300;

const MODELE = "claude-opus-5-5";

function aDesIdentifiants(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

function repondre(corps: ReponseAnalyse, status = 200) {
  return NextResponse.json(corps, { status });
}

export async function POST(req: Request) {
  let brut: unknown;
  try {
    brut = await req.json();
  } catch {
    return repondre({ ok: false, erreur: "Requête illisible." }, 400);
  }

  const requete = RequeteAnalyseSchema.safeParse(brut);
  if (!requete.success) {
    return repondre({ ok: false, erreur: "Données invalides : " + requete.error.issues[0]?.message }, 400);
  }
  const { contexte, images, demo } = requete.data;

  if (demo || !aDesIdentifiants()) {
    return repondre({ ok: true, demo: true, analyse: analyseDemo(images.map((i) => i.t)) });
  }

  // Chaque image est précédée de son horodatage pour que Claude puisse situer les moments.
  const contenu: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const image of images) {
    contenu.push({ type: "text", text: `Image à t = ${image.t.toFixed(2)} s` });
    contenu.push({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: image.data },
    });
  }
  contenu.push({ type: "text", text: texteContexte(contexte) });

  const client = new Anthropic();

  try {
    const reponse = await client.beta.messages.parse({
      model: MODELE,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "high",
        format: betaZodOutputFormat(AnalyseSchema),
      },
      system: [{ type: "text", text: PROMPT_SYSTEME, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: contenu }],
    });

    if (reponse.stop_reason === "refusal") {
      return repondre({ ok: false, erreur: "L'analyse a été refusée par le modèle pour ce clip." }, 422);
    }
    if (reponse.stop_reason === "max_tokens") {
      return repondre({ ok: false, erreur: "Réponse trop longue : essaie avec moins d'images." }, 422);
    }
    if (!reponse.parsed_output) {
      return repondre({ ok: false, erreur: "La réponse du modèle n'a pas pu être lue." }, 502);
    }

    const analyse = reponse.parsed_output;
    analyse.moments.sort((a, b) => a.temps - b.temps);
    return repondre({ ok: true, demo: false, analyse });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return repondre({ ok: false, erreur: "Clé API Anthropic invalide." }, 500);
    }
    if (err instanceof Anthropic.RateLimitError) {
      return repondre({ ok: false, erreur: "Trop de demandes en même temps, réessaie dans une minute." }, 429);
    }
    if (err instanceof Anthropic.BadRequestError) {
      return repondre({ ok: false, erreur: "Requête refusée par l'API : " + err.message }, 400);
    }
    if (err instanceof Anthropic.APIError) {
      return repondre({ ok: false, erreur: "Erreur du service d'IA, réessaie." }, 502);
    }
    throw err;
  }
}
