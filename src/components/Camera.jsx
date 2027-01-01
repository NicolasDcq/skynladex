import { useEffect, useRef } from "react";

const FRAME = 900; // plus grand côté analysé
const GUIDE = 0.62; // largeur du cadre de visée, en part de la largeur de l'image

/**
 * Caméra : analyse en continu, et rend une carte vue deux fois de suite (onFound), puis s'arrête.
 * Avec onFrame, elle ne s'arrête pas et rend chaque image analysée, reconnue ou non.
 */
export default function Camera({ engine, onFound, onFrame, onUnavailable, children }) {
  const videoRef = useRef(null);
  const callbacks = useRef({});
  callbacks.current = { onFound, onFrame, onUnavailable };

  useEffect(() => {
    let active = true;
    let stream;
    let awake; // l'écran reste allumé pendant le scan
    let timer;
    let last = null;
    const canvas = document.createElement("canvas");

    const look = async () => {
      const video = videoRef.current;
      if (!active || !video) return;
      if (video.videoWidth && !document.hidden) {
        const scale = Math.min(1, FRAME / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas
          .getContext("2d", { willReadFrequently: true })
          .drawImage(video, 0, 0, canvas.width, canvas.height);
        const guide = Math.min(canvas.width * GUIDE, (canvas.height * 0.86 * 63) / 88);
        const found = await engine.frame(canvas, guide);
        if (!active) return;
        const id = found?.matches[0].card.id ?? null;
        if (callbacks.current.onFrame) {
          callbacks.current.onFrame(found, canvas);
        } else if (id && id === last) {
          callbacks.current.onFound(found, canvas);
          return;
        }
        last = id;
      }
      timer = setTimeout(look, 120);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 } },
        });
        if (!active) return stream.getTracks().forEach((t) => t.stop());
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        look();
        awake = await navigator.wakeLock?.request("screen").catch(() => null);
        if (!active) awake?.release();
      } catch {
        if (active) callbacks.current.onUnavailable();
      }
    })();
    return () => {
      active = false;
      clearTimeout(timer);
      awake?.release();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [engine]);

  return (
    <div className="camera">
      <video ref={videoRef} muted playsInline />
      <div className="aim" aria-hidden="true" />
      {children ?? <p>Place la carte dans le cadre</p>}
    </div>
  );
}
