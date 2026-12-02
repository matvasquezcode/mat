"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import type { Moment } from "@/lib/schema";

export type Outil = "aucun" | "fleche" | "cercle" | "ligne";

export type Annotation = {
  id: string;
  frame: number;
  type: "fleche" | "cercle" | "ligne";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  couleur: string;
  source: "coach" | "ia";
};

export type LecteurAPI = {
  allerA: (t: number) => void;
  tempsActuel: () => number;
};

type Props = {
  src: string;
  fps: number;
  annotations: Annotation[];
  onAjouterAnnotation: (a: Annotation) => void;
  onEffacerImage: (frame: number) => void;
  moments: Moment[];
  momentActif: number | null;
  onChoisirMoment: (index: number) => void;
  segment: { debut: number; fin: number } | null;
  onDuree: (d: number) => void;
  ref?: Ref<LecteurAPI>;
};

const COULEURS = [
  { nom: "Rouge", valeur: "#E3263F" },
  { nom: "Bleu", valeur: "#3D7FD9" },
  { nom: "Jaune", valeur: "#F2C230" },
  { nom: "Blanc", valeur: "#FFFFFF" },
];

const VITESSES = [0.1, 0.25, 0.5, 1];

export function indexImage(t: number, fps: number) {
  return Math.floor(t * fps + 0.001);
}

function formatTemps(t: number, fps: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const f = Math.floor((t % 1) * fps);
  return `${m}:${String(s).padStart(2, "0")}.${String(f).padStart(2, "0")}`;
}

/** Rectangle réellement occupé par l'image dans l'élément vidéo (object-fit: contain). */
function rectContenu(video: HTMLVideoElement) {
  const w = video.clientWidth;
  const h = video.clientHeight;
  const vw = video.videoWidth || w;
  const vh = video.videoHeight || h;
  const echelle = Math.min(w / vw, h / vh);
  const cw = vw * echelle;
  const ch = vh * echelle;
  return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch };
}

function dessinerAnnotation(
  ctx: CanvasRenderingContext2D,
  a: Pick<Annotation, "type" | "x1" | "y1" | "x2" | "y2" | "couleur" | "source">,
  r: { x: number; y: number; w: number; h: number },
) {
  const x1 = r.x + a.x1 * r.w;
  const y1 = r.y + a.y1 * r.h;
  const x2 = r.x + a.x2 * r.w;
  const y2 = r.y + a.y2 * r.h;
  const epaisseur = Math.max(3, r.w / 260);

  ctx.save();
  ctx.strokeStyle = a.couleur;
  ctx.fillStyle = a.couleur;
  ctx.lineWidth = epaisseur;
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 4;
  if (a.source === "ia") ctx.setLineDash([epaisseur * 3, epaisseur * 2]);

  if (a.type === "cercle") {
    const rayon = Math.hypot(x2 - x1, y2 - y1);
    ctx.beginPath();
    ctx.ellipse(x1, y1, rayon, rayon * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (a.type === "fleche") {
      ctx.setLineDash([]);
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const pointe = epaisseur * 4.5;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - pointe * Math.cos(angle - 0.45), y2 - pointe * Math.sin(angle - 0.45));
      ctx.lineTo(x2 - pointe * Math.cos(angle + 0.45), y2 - pointe * Math.sin(angle + 0.45));
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

export default function FramePlayer({
  src,
  fps,
  annotations,
  onAjouterAnnotation,
  onEffacerImage,
  moments,
  momentActif,
  onChoisirMoment,
  segment,
  onDuree,
  ref,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scenRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const [temps, setTemps] = useState(0);
  const [duree, setDuree] = useState(0);
  const [enLecture, setEnLecture] = useState(false);
  const [vitesse, setVitesse] = useState(1);
  const [outil, setOutil] = useState<Outil>("aucun");
  const [couleur, setCouleur] = useState(COULEURS[0].valeur);
  const [brouillon, setBrouillon] = useState<Omit<Annotation, "id" | "frame" | "source"> | null>(null);

  // L'image k couvre l'intervalle [k/fps, (k+1)/fps[ ; la petite marge absorbe les arrondis du décodeur.
  const frameActuelle = indexImage(temps, fps);

  const allerA = useCallback(
    (t: number) => {
      const v = videoRef.current;
      if (!v) return;
      const borne = Math.max(0, Math.min(t, (v.duration || 0) - 1 / fps / 2));
      v.currentTime = borne;
      setTemps(borne);
    },
    [fps],
  );

  useImperativeHandle(ref, () => ({ allerA, tempsActuel: () => videoRef.current?.currentTime ?? 0 }), [allerA]);

  const avancer = useCallback(
    (images: number) => {
      const v = videoRef.current;
      if (!v) return;
      v.pause();
      // On vise le milieu de l'image cible pour éviter de retomber sur la précédente à cause des arrondis.
      const cible = (indexImage(v.currentTime, fps) + images + 0.5) / fps;
      allerA(cible);
    },
    [allerA, fps],
  );

  const basculerLecture = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  }, []);

  // Suivi du temps pendant la lecture (plus fluide que timeupdate).
  useEffect(() => {
    if (!enLecture) return;
    let id = 0;
    const boucle = () => {
      if (videoRef.current) setTemps(videoRef.current.currentTime);
      id = requestAnimationFrame(boucle);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, [enLecture]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = vitesse;
  }, [vitesse]);

  // Raccourcis clavier.
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement;
      if (cible.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        avancer(e.shiftKey ? 10 : 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        avancer(e.shiftKey ? -10 : -1);
      } else if (e.key === " " && !cible.closest("button")) {
        e.preventDefault();
        basculerLecture();
      }
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [avancer, basculerLecture]);

  // Redessine la couche d'annotations.
  const redessiner = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const dpr = window.devicePixelRatio || 1;
    const w = video.clientWidth;
    const h = video.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (enLecture) return;
    const r = rectContenu(video);
    for (const a of annotations) {
      if (a.frame === frameActuelle) dessinerAnnotation(ctx, a, r);
    }
    if (brouillon) dessinerAnnotation(ctx, { ...brouillon, source: "coach" }, r);
  }, [annotations, brouillon, enLecture, frameActuelle]);

  useEffect(() => {
    redessiner();
  }, [redessiner]);

  useEffect(() => {
    const scene = scenRef.current;
    if (!scene) return;
    const obs = new ResizeObserver(() => redessiner());
    obs.observe(scene);
    return () => obs.disconnect();
  }, [redessiner]);

  // Dessin à la souris ou au doigt.
  const pointNormalise = (e: React.PointerEvent) => {
    const video = videoRef.current!;
    const box = video.getBoundingClientRect();
    const r = rectContenu(video);
    return {
      x: Math.min(1, Math.max(0, (e.clientX - box.left - r.x) / r.w)),
      y: Math.min(1, Math.max(0, (e.clientY - box.top - r.y) / r.h)),
    };
  };

  const debutDessin = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (outil === "aucun") return;
    videoRef.current?.pause();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pointNormalise(e);
    setBrouillon({ type: outil, x1: p.x, y1: p.y, x2: p.x, y2: p.y, couleur });
  };

  const suiteDessin = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!brouillon) return;
    const p = pointNormalise(e);
    setBrouillon({ ...brouillon, x2: p.x, y2: p.y });
  };

  const finDessin = () => {
    if (!brouillon) return;
    if (Math.hypot(brouillon.x2 - brouillon.x1, brouillon.y2 - brouillon.y1) > 0.01) {
      onAjouterAnnotation({
        ...brouillon,
        id: crypto.randomUUID(),
        frame: frameActuelle,
        source: "coach",
      });
    }
    setBrouillon(null);
  };

  // Barre de temps : clic ou glisser pour se déplacer.
  const tempsDepuisTimeline = (clientX: number) => {
    const box = timelineRef.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - box.left) / box.width)) * duree;
  };

  const surTimeline = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    videoRef.current?.pause();
    e.currentTarget.setPointerCapture(e.pointerId);
    allerA(tempsDepuisTimeline(e.clientX));
  };

  const annotationsIci = annotations.filter((a) => a.frame === frameActuelle);
  const pct = (t: number) => (duree ? (t / duree) * 100 : 0);

  return (
    <div className="lecteur">
      <div className="scene" ref={scenRef}>
        <video
          ref={videoRef}
          src={src}
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            setDuree(e.currentTarget.duration);
            onDuree(e.currentTarget.duration);
            redessiner();
          }}
          onPlay={() => setEnLecture(true)}
          onPause={(e) => {
            setEnLecture(false);
            setTemps(e.currentTarget.currentTime);
          }}
          onSeeked={(e) => setTemps(e.currentTarget.currentTime)}
          onClick={outil === "aucun" ? basculerLecture : undefined}
        />
        <canvas
          ref={canvasRef}
          className={outil === "aucun" ? "couche" : "couche couche--dessin"}
          onPointerDown={debutDessin}
          onPointerMove={suiteDessin}
          onPointerUp={finDessin}
          onPointerCancel={() => setBrouillon(null)}
        />
        <div className="scene__repere" aria-live="polite">
          Image {frameActuelle}
          {annotationsIci.some((a) => a.source === "ia") && <span> · dessin de l&apos;IA en pointillé</span>}
        </div>
      </div>

      <div
        className="timeline"
        ref={timelineRef}
        onPointerDown={surTimeline}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) allerA(tempsDepuisTimeline(e.clientX));
        }}
        role="slider"
        aria-label="Position dans le clip"
        aria-valuemin={0}
        aria-valuemax={Math.round(duree * 100) / 100}
        aria-valuenow={Math.round(temps * 100) / 100}
        aria-valuetext={formatTemps(temps, fps)}
        tabIndex={0}
      >
        <div className="timeline__glace">
          <span className="timeline__ligne timeline__ligne--bleue" style={{ left: "33%" }} />
          <span className="timeline__ligne timeline__ligne--rouge" style={{ left: "50%" }} />
          <span className="timeline__ligne timeline__ligne--bleue" style={{ left: "67%" }} />
          {segment && (
            <span
              className="timeline__segment"
              style={{ left: pct(segment.debut) + "%", width: pct(segment.fin - segment.debut) + "%" }}
            />
          )}
          <span className="timeline__progres" style={{ width: pct(temps) + "%" }} />
          <span className="timeline__tete" style={{ left: pct(temps) + "%" }} />
        </div>
        {moments.map((m, i) => (
          <button
            key={i}
            type="button"
            className={`marqueur marqueur--${m.verdict}${momentActif === i ? " marqueur--actif" : ""}`}
            style={{ left: pct(m.temps) + "%" }}
            onClick={() => onChoisirMoment(i)}
            title={`${formatTemps(m.temps, fps)} · ${m.titre}`}
            aria-label={`Moment ${i + 1} : ${m.titre}`}
          />
        ))}
      </div>

      <div className="controles">
        <div className="controles__groupe">
          <button type="button" className="btn btn--icone" onClick={() => avancer(-10)} title="Reculer de 10 images (Maj + ←)">
            −10
          </button>
          <button type="button" className="btn btn--icone" onClick={() => avancer(-1)} title="Image précédente (←)">
            ◀︎ 1
          </button>
          <button type="button" className="btn btn--lecture" onClick={basculerLecture} title="Lecture / pause (espace)">
            {enLecture ? "Pause" : "Lecture"}
          </button>
          <button type="button" className="btn btn--icone" onClick={() => avancer(1)} title="Image suivante (→)">
            1 ▶︎
          </button>
          <button type="button" className="btn btn--icone" onClick={() => avancer(10)} title="Avancer de 10 images (Maj + →)">
            +10
          </button>
          <span className="controles__temps">
            {formatTemps(temps, fps)} <span className="discret">/ {formatTemps(duree, fps)}</span>
          </span>
        </div>

        <div className="controles__groupe" role="group" aria-label="Vitesse">
          {VITESSES.map((v) => (
            <button
              key={v}
              type="button"
              className={vitesse === v ? "puce puce--on" : "puce"}
              aria-pressed={vitesse === v}
              onClick={() => setVitesse(v)}
            >
              {v === 1 ? "1×" : `${v}×`}
            </button>
          ))}
        </div>
      </div>

      <div className="outils">
        <div className="controles__groupe" role="group" aria-label="Outil de dessin">
          {(
            [
              ["aucun", "Aucun"],
              ["fleche", "Flèche"],
              ["cercle", "Cercle"],
              ["ligne", "Ligne"],
            ] as const
          ).map(([val, nom]) => (
            <button
              key={val}
              type="button"
              className={outil === val ? "puce puce--on" : "puce"}
              aria-pressed={outil === val}
              onClick={() => setOutil(val)}
            >
              {nom}
            </button>
          ))}
        </div>
        <div className="controles__groupe" role="group" aria-label="Couleur">
          {COULEURS.map((c) => (
            <button
              key={c.valeur}
              type="button"
              className={couleur === c.valeur ? "pastille pastille--on" : "pastille"}
              style={{ background: c.valeur }}
              aria-label={c.nom}
              aria-pressed={couleur === c.valeur}
              onClick={() => setCouleur(c.valeur)}
            />
          ))}
          <button
            type="button"
            className="btn btn--texte"
            disabled={annotationsIci.length === 0}
            onClick={() => onEffacerImage(frameActuelle)}
          >
            Effacer cette image
          </button>
        </div>
      </div>
    </div>
  );
}
