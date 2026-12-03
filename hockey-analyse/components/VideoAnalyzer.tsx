"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AnalysisPanel from "./AnalysisPanel";
import FramePlayer, { indexImage, type Annotation, type LecteurAPI } from "./FramePlayer";
import { extraireImages } from "@/lib/frames";
import type { Analyse, Contexte, ReponseAnalyse } from "@/lib/schema";

type Statut =
  | { etape: "pret" }
  | { etape: "extraction"; fait: number; total: number }
  | { etape: "analyse"; depuis: number }
  | { etape: "erreur"; message: string };

const NIVEAUX = ["M11", "M13", "M15", "M18", "Junior", "Collégial / universitaire", "Adulte"];

const COULEUR_VERDICT = { bon: "#3D7FD9", a_corriger: "#E3263F", neutre: "#F2C230" } as const;

function lireTemps(t: number) {
  const m = Math.floor(t / 60);
  return `${m}:${(t % 60).toFixed(1).padStart(4, "0")}`;
}

export default function VideoAnalyzer() {
  const lecteur = useRef<LecteurAPI>(null);
  const [clip, setClip] = useState<{ url: string; nom: string } | null>(null);
  const [glisse, setGlisse] = useState(false);
  const [fps, setFps] = useState(30);
  const [duree, setDuree] = useState(0);
  const [segment, setSegment] = useState<{ debut: number; fin: number } | null>(null);
  const [nbImages, setNbImages] = useState(20);
  const [contexte, setContexte] = useState<Contexte>({
    position: "attaquant",
    identification: "",
    niveau: "M15",
    focus: "",
  });
  const [demo, setDemo] = useState(false);
  const [statut, setStatut] = useState<Statut>({ etape: "pret" });
  const [resultat, setResultat] = useState<{ analyse: Analyse; demo: boolean } | null>(null);
  const [momentActif, setMomentActif] = useState<number | null>(null);
  const [annotationsCoach, setAnnotationsCoach] = useState<Annotation[]>([]);
  const [chrono, setChrono] = useState(0);

  // Libère l'URL locale du clip quand on en change.
  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url);
  }, [clip]);

  useEffect(() => {
    if (statut.etape !== "analyse") return;
    const id = setInterval(() => setChrono(Math.round((Date.now() - statut.depuis) / 1000)), 500);
    return () => clearInterval(id);
  }, [statut]);

  const annotationsIA = useMemo<Annotation[]>(() => {
    if (!resultat) return [];
    return resultat.analyse.moments.flatMap((m, i) =>
      m.annotation
        ? [
            {
              ...m.annotation,
              id: "ia-" + i,
              frame: indexImage(m.temps, fps),
              couleur: COULEUR_VERDICT[m.verdict],
              source: "ia" as const,
            },
          ]
        : [],
    );
  }, [resultat, fps]);

  const choisirFichier = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      setStatut({ etape: "erreur", message: "Ce fichier n'est pas une vidéo." });
      return;
    }
    setClip({ url: URL.createObjectURL(f), nom: f.name });
    setResultat(null);
    setMomentActif(null);
    setAnnotationsCoach([]);
    setSegment(null);
    setStatut({ etape: "pret" });
  };

  const choisirMoment = (i: number, moments = resultat?.analyse.moments) => {
    setMomentActif(i);
    const m = moments?.[i];
    // On vise le milieu de l'image pour retomber exactement sur celle du dessin de l'IA.
    if (m) lecteur.current?.allerA((indexImage(m.temps, fps) + 0.5) / fps);
  };

  const lancer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clip) return;
    const debut = segment?.debut ?? 0;
    const fin = segment?.fin ?? duree;
    try {
      setStatut({ etape: "extraction", fait: 0, total: nbImages });
      const images = await extraireImages(clip.url, debut, fin, nbImages, (fait, total) =>
        setStatut({ etape: "extraction", fait, total }),
      );
      setStatut({ etape: "analyse", depuis: Date.now() });
      setChrono(0);
      const rep = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contexte, images, demo }),
      });
      const corps = (await rep.json().catch(() => null)) as ReponseAnalyse | null;
      if (!corps) throw new Error("Le serveur n'a pas répondu correctement (code " + rep.status + ").");
      if (!corps.ok) throw new Error(corps.erreur);
      setResultat({ analyse: corps.analyse, demo: corps.demo });
      setStatut({ etape: "pret" });
      if (corps.analyse.moments.length) choisirMoment(0, corps.analyse.moments);
    } catch (err) {
      setStatut({ etape: "erreur", message: err instanceof Error ? err.message : "Erreur inconnue." });
    }
  };

  const occupe = statut.etape === "extraction" || statut.etape === "analyse";

  if (!clip) {
    return (
      <main className="accueil">
        <h1 className="accueil__titre">
          Revois ta présence.
          <br />
          Image par image.
        </h1>
        <p className="accueil__texte">
          Dépose un clip de match. L&apos;IA suit ton joueur, juge ses décisions et son positionnement,
          te dit quoi travailler et te compare aux standards de la LNH.
        </p>
        <label
          className={glisse ? "depot depot--survol" : "depot"}
          onDragOver={(e) => {
            e.preventDefault();
            setGlisse(true);
          }}
          onDragLeave={() => setGlisse(false)}
          onDrop={(e) => {
            e.preventDefault();
            setGlisse(false);
            choisirFichier(e.dataTransfer.files[0]);
          }}
        >
          <input
            type="file"
            accept="video/*"
            className="visuellement-cache"
            onChange={(e) => choisirFichier(e.target.files?.[0])}
          />
          <span className="depot__titre">Choisir un clip</span>
          <span className="depot__aide">ou glisse-le ici · MP4, MOV, WebM · le clip reste sur ton appareil</span>
        </label>
        {statut.etape === "erreur" && <p className="erreur">{statut.message}</p>}
        <ol className="etapes">
          <li>
            <strong>Dépose le clip</strong> et repère le moment avec le lecteur image par image.
          </li>
          <li>
            <strong>Décris ton joueur</strong> : numéro, couleur du chandail, position, niveau.
          </li>
          <li>
            <strong>Lis le rapport</strong> : chaque moment est marqué sur la vidéo, avec la meilleure option
            dessinée.
          </li>
        </ol>
      </main>
    );
  }

  return (
    <main className="atelier">
      <div className="atelier__video">
        <div className="atelier__fichier">
          <span title={clip.nom}>{clip.nom}</span>
          <label className="btn btn--texte">
            Changer de clip
            <input
              type="file"
              accept="video/*"
              className="visuellement-cache"
              onChange={(e) => choisirFichier(e.target.files?.[0])}
            />
          </label>
        </div>
        <FramePlayer
          ref={lecteur}
          src={clip.url}
          fps={fps}
          annotations={[...annotationsIA, ...annotationsCoach]}
          onAjouterAnnotation={(a) => setAnnotationsCoach((l) => [...l, a])}
          onEffacerImage={(frame) => {
            setAnnotationsCoach((l) => l.filter((a) => a.frame !== frame));
          }}
          moments={resultat?.analyse.moments ?? []}
          momentActif={momentActif}
          onChoisirMoment={(i) => choisirMoment(i)}
          segment={segment}
          onDuree={setDuree}
        />
        <p className="raccourcis">
          ← → une image · Maj + ← → dix images · Espace lecture/pause · Choisis un outil pour dessiner sur
          l&apos;image arrêtée
        </p>
      </div>

      <aside className="atelier__cote">
        {resultat ? (
          <AnalysisPanel
            analyse={resultat.analyse}
            demo={resultat.demo}
            fps={fps}
            momentActif={momentActif}
            onChoisirMoment={(i) => choisirMoment(i)}
            onNouvelle={() => {
              setResultat(null);
              setMomentActif(null);
            }}
          />
        ) : (
          <form className="formulaire" onSubmit={lancer}>
            <h2>Analyser ce clip</h2>

            <fieldset className="champ">
              <legend>Position</legend>
              <div className="choix">
                {(
                  [
                    ["attaquant", "Attaquant"],
                    ["defenseur", "Défenseur"],
                    ["gardien", "Gardien"],
                  ] as const
                ).map(([val, nom]) => (
                  <label key={val} className={contexte.position === val ? "puce puce--on" : "puce"}>
                    <input
                      type="radio"
                      name="position"
                      value={val}
                      checked={contexte.position === val}
                      onChange={() => setContexte({ ...contexte, position: val })}
                      className="visuellement-cache"
                    />
                    {nom}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="champ">
              <span>Comment reconnaître le joueur</span>
              <input
                required
                maxLength={200}
                placeholder="Ex. : no 17, chandail blanc, casque noir"
                value={contexte.identification}
                onChange={(e) => setContexte({ ...contexte, identification: e.target.value })}
              />
            </label>

            <label className="champ">
              <span>Niveau</span>
              <select
                value={contexte.niveau}
                onChange={(e) => setContexte({ ...contexte, niveau: e.target.value })}
              >
                {NIVEAUX.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>

            <label className="champ">
              <span>
                Question précise <span className="discret">(facultatif)</span>
              </span>
              <textarea
                rows={3}
                maxLength={500}
                placeholder="Ex. : est-ce que je me place bien en repli défensif ?"
                value={contexte.focus}
                onChange={(e) => setContexte({ ...contexte, focus: e.target.value })}
              />
            </label>

            <fieldset className="champ">
              <legend>Partie du clip à analyser</legend>
              <div className="segment">
                <button
                  type="button"
                  className="btn btn--contour"
                  onClick={() => {
                    const t = lecteur.current?.tempsActuel() ?? 0;
                    setSegment({ debut: t, fin: Math.max(t + 0.5, segment?.fin ?? duree) });
                  }}
                >
                  Début ici
                </button>
                <button
                  type="button"
                  className="btn btn--contour"
                  onClick={() => {
                    const t = lecteur.current?.tempsActuel() ?? duree;
                    setSegment({ debut: Math.min(segment?.debut ?? 0, Math.max(0, t - 0.5)), fin: t });
                  }}
                >
                  Fin ici
                </button>
                <span className="segment__valeur">
                  {segment ? `${lireTemps(segment.debut)} → ${lireTemps(segment.fin)}` : "Tout le clip"}
                </span>
                {segment && (
                  <button type="button" className="btn btn--texte" onClick={() => setSegment(null)}>
                    Tout
                  </button>
                )}
              </div>
            </fieldset>

            <div className="champ champ--deux">
              <label>
                <span>Images envoyées</span>
                <select value={nbImages} onChange={(e) => setNbImages(Number(e.target.value))}>
                  <option value={12}>12 · rapide</option>
                  <option value={20}>20 · équilibré</option>
                  <option value={32}>32 · détaillé</option>
                </select>
              </label>
              <label>
                <span>Images par seconde du clip</span>
                <select value={fps} onChange={(e) => setFps(Number(e.target.value))}>
                  <option value={24}>24</option>
                  <option value={30}>30</option>
                  <option value={60}>60</option>
                </select>
              </label>
            </div>

            <label className="case">
              <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
              Mode démo (rapport d&apos;exemple, sans IA)
            </label>

            <button type="submit" className="btn btn--principal" disabled={occupe || !duree}>
              {statut.etape === "extraction"
                ? `Extraction des images ${statut.fait}/${statut.total}`
                : statut.etape === "analyse"
                  ? `Analyse en cours · ${chrono} s`
                  : "Lancer l'analyse"}
            </button>
            {statut.etape === "analyse" && (
              <p className="discret">Compte une à deux minutes pour une analyse complète.</p>
            )}
            {statut.etape === "erreur" && <p className="erreur">{statut.message}</p>}
          </form>
        )}
      </aside>
    </main>
  );
}
