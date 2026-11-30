"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="site-shell" style={{ maxWidth: 480, margin: "3rem auto", padding: "0 1rem" }}>
      <h1>PulseGay</h1>
      <p>Un problème est survenu. Tu peux réessayer.</p>
      <button type="button" onClick={reset}>
        Réessayer
      </button>
    </main>
  );
}
