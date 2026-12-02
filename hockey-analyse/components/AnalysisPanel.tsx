"use client";

import { useState } from "react";
import {
  LIBELLES_CATEGORIE,
  LIBELLES_VERDICT,
  type Analyse,
} from "@/lib/schema";

type Props = {
  analyse: Analyse;
  demo: boolean;
  fps: number;
  momentActif: number | null;
  onChoisirMoment: (index: number) => void;
  onNouvelle: () => void;
};

type Onglet = "moments" | "priorites" | "pro" | "bilan";

const ONGLETS: [Onglet, string][] = [
  ["moments", "Moments"],
  ["priorites", "À travailler"],
  ["pro", "Comparaison pro"],
  ["bilan", "Bilan"],
];

const NOTES: [keyof Analyse["notes"], string][] = [
  ["decision", "Décision"],
  ["positionnement", "Positionnement"],
  ["patinage", "Patinage"],
  ["maniement", "Maniement"],
];

function temps(t: number) {
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(1).padStart(4, "0");
  return `${m}:${s}`;
}

export default function AnalysisPanel({
  analyse,
  demo,
  momentActif,
  onChoisirMoment,
  onNouvelle,
}: Props) {
  const [onglet, setOnglet] = useState<Onglet>("moments");

  return (
    <section className="rapport" aria-labelledby="titre-rapport">
      <div className="rapport__entete">
        <h2 id="titre-rapport">Rapport</h2>
        <button type="button" className="btn btn--texte" onClick={onNouvelle}>
          Nouvelle analyse
        </button>
      </div>

      {demo && (
        <p className="avis">
          Mode démo : rapport d&apos;exemple, l&apos;IA n&apos;a pas regardé ton clip. Ajoute une clé API
          Anthropic sur le serveur pour une vraie analyse.
        </p>
      )}

      <dl className="notes">
        {NOTES.map(([cle, nom]) => {
          const n = Math.max(0, Math.min(10, Math.round(analyse.notes[cle])));
          return (
            <div key={cle} className="note">
              <dt>{nom}</dt>
              <dd>
                <span className="note__chiffre">{n}</span>
                <span className="note__sur">/10</span>
                <span className="note__barre" aria-hidden="true">
                  <span style={{ width: n * 10 + "%" }} />
                </span>
              </dd>
            </div>
          );
        })}
      </dl>

      <p className="rapport__resume">{analyse.resume}</p>

      <div className="onglets" role="tablist">
        {ONGLETS.map(([val, nom]) => (
          <button
            key={val}
            type="button"
            role="tab"
            aria-selected={onglet === val}
            className={onglet === val ? "onglet onglet--on" : "onglet"}
            onClick={() => setOnglet(val)}
          >
            {nom}
          </button>
        ))}
      </div>

      <div className="rapport__corps" role="tabpanel">
        {onglet === "moments" && (
          <ol className="moments">
            {analyse.moments.map((m, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={`moment moment--${m.verdict}${momentActif === i ? " moment--actif" : ""}`}
                  onClick={() => onChoisirMoment(i)}
                  aria-current={momentActif === i}
                >
                  <span className="moment__haut">
                    <span className="moment__temps">{temps(m.temps)}</span>
                    <span className="moment__verdict">{LIBELLES_VERDICT[m.verdict]}</span>
                    <span className="moment__cat">{LIBELLES_CATEGORIE[m.categorie]}</span>
                  </span>
                  <span className="moment__titre">{m.titre}</span>
                  {momentActif === i && (
                    <span className="moment__detail">
                      <span>{m.observation}</span>
                      <span className="moment__mieux">
                        <strong>{m.verdict === "bon" ? "À reproduire" : "Meilleure option"}</strong>{" "}
                        {m.meilleure_option}
                      </span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        )}

        {onglet === "priorites" && (
          <ol className="priorites">
            {analyse.priorites.map((p, i) => (
              <li key={i}>
                <h3>{p.titre}</h3>
                <p>{p.pourquoi}</p>
                <p className="exercice">
                  <strong>Exercice</strong> {p.exercice}
                </p>
              </li>
            ))}
          </ol>
        )}

        {onglet === "pro" && (
          <div className="pro">
            {analyse.comparaison_pro.map((c, i) => (
              <article key={i} className="pro__ligne">
                <h3>{c.aspect}</h3>
                <div className="pro__colonnes">
                  <div>
                    <h4>Chez les pros</h4>
                    <p>{c.standard_pro}</p>
                  </div>
                  <div>
                    <h4>Dans ton clip</h4>
                    <p>{c.ecart}</p>
                  </div>
                </div>
                <p className="pro__conseil">{c.conseil}</p>
              </article>
            ))}
          </div>
        )}

        {onglet === "bilan" && (
          <div className="bilan">
            <h3>Forces</h3>
            <ul>
              {analyse.forces.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
            <h3>Joueur suivi</h3>
            <p>{analyse.joueur_suivi}</p>
            <h3>Limites de l&apos;analyse</h3>
            <p>{analyse.limites}</p>
          </div>
        )}
      </div>
    </section>
  );
}
