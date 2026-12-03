/** Extraction d'images d'une vidéo, côté navigateur, pour les envoyer à l'analyse. */

export type ImageExtraite = { t: number; data: string };

const LARGEUR_MAX = 1280;

function attendreSeek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const ok = () => {
      video.removeEventListener("seeked", ok);
      video.removeEventListener("error", ko);
      resolve();
    };
    const ko = () => {
      video.removeEventListener("seeked", ok);
      video.removeEventListener("error", ko);
      reject(new Error("Impossible de lire la vidéo à " + t.toFixed(2) + " s"));
    };
    video.addEventListener("seeked", ok);
    video.addEventListener("error", ko);
    video.currentTime = t;
  });
}

/**
 * Prend `nombre` images réparties régulièrement entre `debut` et `fin`.
 * Utilise un élément vidéo séparé pour ne pas déranger le lecteur affiché.
 */
export async function extraireImages(
  url: string,
  debut: number,
  fin: number,
  nombre: number,
  progression?: (fait: number, total: number) => void,
): Promise<ImageExtraite[]> {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.playsInline = true;
  video.src = url;

  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("Format vidéo non pris en charge par ce navigateur."));
  });

  const echelle = Math.min(1, LARGEUR_MAX / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * echelle);
  canvas.height = Math.round(video.videoHeight * echelle);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible.");

  const duree = Math.max(0.1, fin - debut);
  const pas = nombre > 1 ? duree / (nombre - 1) : 0;
  const images: ImageExtraite[] = [];

  for (let i = 0; i < nombre; i++) {
    // On reste un peu avant la fin : certaines vidéos n'ont pas d'image exactement à `duration`.
    const t = Math.min(debut + i * pas, video.duration - 0.05);
    await attendreSeek(video, Math.max(0, t));
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
    images.push({ t: Number(t.toFixed(3)), data: dataUrl.slice(dataUrl.indexOf(",") + 1) });
    progression?.(i + 1, nombre);
  }

  video.removeAttribute("src");
  video.load();
  return images;
}
