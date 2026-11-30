"use client";

import { useState } from "react";

export function CheckoutButton({
  offerId,
  label,
  disabled,
}: {
  offerId: string;
  label: string;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ offerId }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "Paiement indisponible.");
        setBusy(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Réseau indisponible.");
      setBusy(false);
    }
  }

  return (
    <div className="checkout-action">
      <button
        type="button"
        className="button button-gradient"
        disabled={disabled || busy}
        onClick={() => void start()}
      >
        {busy ? "Redirection…" : label}
      </button>
      {error ? <p className="checkout-error">{error}</p> : null}
    </div>
  );
}
