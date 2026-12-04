"use client";

import { useState } from "react";
import { Heart, Info, MoreVertical, Share2, Smartphone } from "lucide-react";

export function InstallationInstructions() {
  const [platform, setPlatform] = useState<"ios" | "android">("ios");
  const steps = platform === "ios"
    ? [{ title: "Ouvre Safari", body: "Retrouve PulseGay dans Safari.", icon: Smartphone }, { title: "Touche Partager", body: "Le carré avec une flèche vers le haut.", icon: Share2 }, { title: "Ajoute le raccourci", body: "Choisis « Sur l’écran d’accueil ».", icon: Heart }]
    : [{ title: "Ouvre Chrome", body: "Retrouve PulseGay dans Chrome.", icon: Smartphone }, { title: "Ouvre le menu ⋮", body: "Les trois points en haut à droite.", icon: MoreVertical }, { title: "Ajoute le raccourci", body: "« Ajouter à l’écran d’accueil » ou « Installer ».", icon: Heart }];
  return (
    <section className="pulse-announcement-install" aria-label="Comment ajouter PulseGay sur ton téléphone">
      <div className="pulse-announcement-platforms" role="group" aria-label="Choisir ton téléphone">
        <button type="button" aria-pressed={platform === "ios"} onClick={() => setPlatform("ios")}>iPhone <span>Safari</span></button>
        <button type="button" aria-pressed={platform === "android"} onClick={() => setPlatform("android")}>Android <span>Chrome</span></button>
      </div>
      <ol className="pulse-announcement-steps" aria-live="polite">{steps.map((step, i) => <li key={step.title}><span className="pulse-announcement-step-icon"><step.icon size={17} aria-hidden="true" /><small>{i + 1}</small></span><strong>{step.title}</strong><p>{step.body}</p></li>)}</ol>
      <p className="pulse-announcement-notifications"><Info size={14} aria-hidden="true" /> Notifications de messages non activées pour le moment.</p>
    </section>
  );
}
