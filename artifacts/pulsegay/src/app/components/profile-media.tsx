"use client";
import { useState } from "react";

type ProfileMediaItem = { url: string; is_video: boolean };
export function ProfileMedia({ photos, pseudo, offset }: {
  photos: ProfileMediaItem[]; pseudo: string; offset?: string;
}) {
  const [index, setIndex] = useState(0);
  const current = photos[index] ?? photos[0];
  if (!current) return <div className="discovery-card-photo discovery-photo-empty">{pseudo[0]?.toUpperCase()}</div>;
  return <div className="discovery-hero-gallery">
    {current.is_video
      ? <video key={current.url} className="discovery-hero-video" controls playsInline preload="metadata"
          src={current.url} aria-label={`Vidéo de ${pseudo}`} />
      : <div className="discovery-card-photo" role="img" aria-label={`Photo de ${pseudo}`} style={{
          backgroundImage: `url(${JSON.stringify(current.url)})`,
          ...(index === 0 && offset && { backgroundSize: "200% 300%", backgroundPosition: offset }),
        }} />}
    {photos.length > 1 && <div className="discovery-hero-thumbs">
      {photos.map((item, i) => <button key={item.url + i} type="button"
        className={`discovery-hero-thumb${i === index ? " active" : ""}`}
        aria-label={item.is_video ? `Vidéo ${i + 1}` : `Photo ${i + 1}`}
        aria-pressed={i === index} onClick={() => setIndex(i)}
        style={!item.is_video ? { backgroundImage: `url(${JSON.stringify(item.url)})` } : undefined}>
        {item.is_video && <span className="discovery-photo-video">▶</span>}
      </button>)}
    </div>}
  </div>;
}
