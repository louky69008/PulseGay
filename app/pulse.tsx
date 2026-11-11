"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

type Account = {
  id: string;
  pseudo: string;
  bio: string | null;
  city: string | null;
  age: number;
};
type Chill = {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string;
  district: string | null;
  starts_at: string;
  capacity: number;
  taken: number;
  owner_id: string;
  organizer: string;
  application_id?: string | null;
  status?: string | null;
  cancelled_at?: string | null;
  address?: string | null;
};
type Application = {
  id: string;
  chill_id: string;
  title: string;
  applicant_id: string;
  pseudo: string;
  note: string | null;
  status: string;
};
type Member = {
  id: string;
  pseudo: string;
  bio: string | null;
  city: string | null;
  age: number;
};
type Notice = {
  id?: string;
  chill_id?: string;
  title?: string;
  status?: string;
  cancelled_at?: string | null;
  decided_at?: string | null;
};
type Data = {
  account: Account | null;
  chills: Chill[];
  applications: Application[];
  members: Member[];
  notifications: Notice[];
};
type Message = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};
type ApiResponse = Partial<Data> & { error?: string; messages?: Message[] };
type Tab =
  | "discover"
  | "create"
  | "requests"
  | "messages"
  | "members"
  | "profile";
const tabs: [Tab, string][] = [
  ["discover", "Chills"],
  ["requests", "Mes chills"],
  ["messages", "Messages"],
  ["members", "Membres"],
  ["profile", "Profil"],
];
const empty: Data = {
  account: null,
  chills: [],
  applications: [],
  members: [],
  notifications: [],
};
const categories = [
  { value: "sortie", label: "Sortie" },
  { value: "soiree", label: "Soirée" },
  { value: "rassemblement", label: "Rassemblement" },
];
const categoryLabel = (value: string) =>
  categories.find((c) => c.value === value)?.label ?? value;
function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}
function ageAllowed(birthdate: string) {
  const d = new Date(`${birthdate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (
    now.getMonth() < d.getMonth() ||
    (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())
  )
    age--;
  return age >= 18;
}

export default function PulseApp() {
  const [data, setData] = useState<Data>(empty);
  const loadVersion = useRef(0);
  const [dataUpdatedAt, setDataUpdatedAt] = useState(0);
  const [tab, setTab] = useState<Tab>("discover");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [applyId, setApplyId] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState("");
  const [reportTarget, setReportTarget] = useState<{
    kind: string;
    id: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatBody, setChatBody] = useState("");
  const [chatRevision, setChatRevision] = useState(0);
  const [profile, setProfile] = useState({
    pseudo: "",
    bio: "",
    city: "",
    birthdate: "",
    consent: false,
  });
  const [create, setCreate] = useState({
    title: "",
    description: "",
    category: "soiree",
    city: "",
    district: "",
    starts_at: "",
    capacity: "6",
    address: "",
  });
  const load = useCallback(async (syncForms = true) => {
    const version = ++loadVersion.current;
    try {
      const response = await fetch("/api/pulse", { cache: "no-store" });
      const json = (await response.json()) as ApiResponse;
      if (version !== loadVersion.current) return;
      if (!response.ok)
        throw new Error(json.error || "Impossible de charger votre espace.");
      setData({
        account: json.account ?? null,
        chills: json.chills ?? [],
        applications: json.applications ?? [],
        members: json.members ?? [],
        notifications: json.notifications ?? [],
      });
      setDataUpdatedAt(Date.now());
      const account = json.account;
      if (account && syncForms) {
        setProfile((p) => ({
          ...p,
          pseudo: account.pseudo ?? "",
          bio: account.bio ?? "",
          city: account.city ?? "",
        }));
        setCreate((c) => ({ ...c, city: c.city || account.city || "" }));
      }
      setError("");
    } catch (e) {
      if (version === loadVersion.current)
        setError(e instanceof Error ? e.message : "Une erreur est survenue.");
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  const act = async (payload: Record<string, unknown>, success: string) => {
    setBusy(true);
    setError("");
    setFlash("");
    try {
      const response = await fetch("/api/pulse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as ApiResponse;
      if (!response.ok) throw new Error(json.error || "Cette action a échoué.");
      setFlash(success);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cette action a échoué.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const shown = useMemo(
    () =>
      data.chills.filter(
        (c) =>
          !c.cancelled_at &&
          Date.parse(c.starts_at) > dataUpdatedAt &&
          (!category || c.category === category) &&
          (!query ||
            `${c.title} ${c.description} ${c.city} ${c.district ?? ""}`
              .toLowerCase()
              .includes(query.toLowerCase())),
      ),
    [data.chills, category, query, dataUpdatedAt],
  );
  const own = data.chills.filter((c) => c.owner_id === data.account?.id);
  const ownById = new Map(own.map((chill) => [chill.id, chill]));
  const received = data.applications.filter((a) => ownById.has(a.chill_id));
  const sent = data.chills.filter(
    (c) => c.owner_id !== data.account?.id && c.application_id,
  );
  const threads = [
    ...received
      .filter((a) => a.status !== "rejected")
      .map((a) => ({
        id: a.id,
        person: a.pseudo,
        title: a.title,
        cancelled: Boolean(ownById.get(a.chill_id)?.cancelled_at),
      })),
    ...sent
      .filter((chill) => chill.status !== "rejected")
      .map((chill) => ({
        id: chill.application_id!,
        person: chill.organizer,
        title: chill.title,
        cancelled: Boolean(chill.cancelled_at),
      })),
  ].filter((thread) => !thread.cancelled);
  const selectedApplication = data.applications.find(
    (a) => a.id === selectedChat,
  );
  const selected = data.chills.find(
    (c) =>
      c.application_id === selectedChat ||
      c.id === selectedApplication?.chill_id,
  );
  const selectedStatus = selectedApplication?.status ?? selected?.status;
  const canChat =
    !selected?.cancelled_at &&
    (selectedStatus === "pending" || selectedStatus === "accepted");
  const openChat = (id: string) => {
    setSelectedChat(id);
    setMessages([]);
    setChatBody("");
    setError("");
  };
  useEffect(() => {
    if (!selectedChat || !canChat) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        if (document.visibilityState === "visible") {
          const response = await fetch(
            `/api/pulse?chat=${encodeURIComponent(selectedChat)}`,
            { cache: "no-store", signal: controller.signal },
          );
          const result = (await response.json()) as ApiResponse;
          if (controller.signal.aborted) return;
          if (!response.ok) {
            setMessages([]);
            setError(result.error || "Chat indisponible.");
            return;
          }
          const next = result.messages ?? [];
          setMessages((previous) =>
            previous.length === next.length &&
            previous.every((message, index) => message.id === next[index]?.id)
              ? previous
              : next,
          );
        }
      } catch {
        if (!controller.signal.aborted)
          setError("Connexion au chat interrompue.");
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 4000);
      }
    };
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [selectedChat, canChat, chatRevision]);
  const onProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!data.account && !ageAllowed(profile.birthdate)) {
      setError("PulseGay est réservé aux personnes de 18 ans et plus.");
      return;
    }
    if (!data.account && !profile.consent) {
      setError("Ton consentement est nécessaire pour créer un profil.");
      return;
    }
    const ok = await act(
      { action: "profile", ...profile },
      "Profil enregistré.",
    );
    if (ok) setTab("discover");
  };
  const onCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!create.starts_at) return;
    const ok = await act(
      {
        action: "create",
        ...create,
        capacity: Number(create.capacity),
        starts_at: new Date(create.starts_at).toISOString(),
      },
      "Chill créé.",
    );
    if (ok) {
      setCreate((c) => ({
        ...c,
        title: "",
        description: "",
        district: "",
        starts_at: "",
        address: "",
      }));
      setTab("discover");
    }
  };
  const onApply = async (event: FormEvent) => {
    event.preventDefault();
    if (!applyId) return;
    const ok = await act(
      { action: "apply", id: applyId, note: applyNote },
      "Demande envoyée à l’hôte.",
    );
    if (ok) {
      setApplyId(null);
      setApplyNote("");
    }
  };
  const onSend = async (event: FormEvent) => {
    event.preventDefault();
    const body = chatBody.trim();
    if (!selectedChat || !body || !canChat) return;
    const ok = await act(
      { action: "send", id: selectedChat, body },
      "Message envoyé.",
    );
    if (ok) {
      setChatBody("");
      setChatRevision((revision) => revision + 1);
    }
  };
  const onReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    const ok = await act(
      { action: "report", ...reportTarget, reason: reportReason.trim() },
      "Signalement reçu.",
    );
    if (ok) {
      setReportTarget(null);
      setReportReason("");
    }
  };
  const onDelete = async () => {
    if (
      !window.confirm(
        "Supprimer définitivement votre compte et vos données PulseGay ?",
      )
    )
      return;
    const typed = window.prompt("Pour confirmer, écrivez SUPPRIMER");
    if (typed !== "SUPPRIMER") return;
    const ok = await act(
      { action: "delete", confirm: "SUPPRIMER" },
      "Compte supprimé.",
    );
    if (ok) setTab("profile");
  };
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Le lien natif évite une erreur React constatée avec Vinext. */}
          <a className="brand" href="/">
            <span className="brand-symbol">♥</span>
            <span>
              Pulse<span>Gay</span>
            </span>
          </a>
          <div className="app-header-actions">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Même retour à l’accueil que le logo. */}
            <a href="/">Le site</a>
            <a href="/signout-with-chatgpt?return_to=%2F" target="_top">
              Déconnexion
            </a>
          </div>
        </div>
      </header>
      <main className="app-main">
        <div className="app-topline">
          <div>
            <h1>
              {data.account
                ? `Salut ${data.account.pseudo} 👋`
                : "Bienvenue sur PulseGay"}
            </h1>
            <p>
              {data.account
                ? "Trouve le bon groupe pour ta prochaine sortie."
                : "Crée ton profil pour accéder aux chills et à la communauté."}
            </p>
          </div>
          {data.account && (
            <div className="app-top-actions">
              <button
                className="button button-outline"
                type="button"
                disabled={busy}
                onClick={() => void load(false)}
              >
                Actualiser
              </button>
              <button
                className="button button-gradient"
                type="button"
                onClick={() => setTab("create")}
              >
                + Créer un chill
              </button>
            </div>
          )}
        </div>
        {error && (
          <p className="status-line error" role="alert">
            {error}
          </p>
        )}
        {flash && (
          <p className="status-line success" role="status">
            {flash}
          </p>
        )}
        {loading ? (
          <div className="app-panel">
            <p>Chargement de votre espace…</p>
          </div>
        ) : !data.account ? (
          <Onboarding
            profile={profile}
            setProfile={setProfile}
            onSubmit={onProfile}
            busy={busy}
          />
        ) : (
          <>
            <nav className="app-tabs" aria-label="Sections de l’espace membre">
              {tabs.map(([key, label]) => (
                <button
                  key={key}
                  className={tab === key ? "active" : ""}
                  aria-pressed={tab === key}
                  onClick={() => setTab(key)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </nav>
            {tab === "discover" && (
              <section>
                <div className="app-filter">
                  <input
                    aria-label="Rechercher un chill"
                    placeholder="Rechercher une envie ou une ville…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <select
                    aria-label="Filtrer par catégorie"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">Toutes les catégories</option>
                    {categories.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                {shown.length ? (
                  <div className="app-grid">
                    {shown.map((chill) => (
                      <article className="chill-card" key={chill.id}>
                        <div className="chill-card-cover">
                          <span>{categoryLabel(chill.category)}</span>
                        </div>
                        <div className="chill-card-body">
                          <h3>{chill.title}</h3>
                          <p>{chill.description}</p>
                          <div className="chill-meta">
                            <span>
                              ⌖ {chill.city}
                              {chill.district ? ` · ${chill.district}` : ""}
                            </span>
                            <span>◷ {dateLabel(chill.starts_at)}</span>
                            <span>
                              ♧ {chill.taken}/{chill.capacity}
                            </span>
                          </div>
                          <p>Organisé par {chill.organizer}</p>
                          {chill.owner_id === data.account?.id ? (
                            <>
                              <span className="pill-status">Ton chill</span>
                              <div className="form-actions">
                                <button
                                  className="simple-button"
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    if (window.confirm("Annuler ce chill ?"))
                                      void act(
                                        { action: "cancel", id: chill.id },
                                        "Chill annulé.",
                                      );
                                  }}
                                >
                                  Annuler
                                </button>
                                <button
                                  className="simple-button"
                                  type="button"
                                  onClick={() => setTab("requests")}
                                >
                                  Demandes
                                </button>
                              </div>
                            </>
                          ) : chill.application_id ? (
                            <>
                              <span
                                className={`pill-status ${chill.status ?? ""}`}
                              >
                                Demande{" "}
                                {chill.status === "accepted"
                                  ? "acceptée"
                                  : chill.status === "rejected"
                                    ? "refusée"
                                    : "en attente"}
                              </span>
                              {chill.status === "accepted" && (
                                <div className="detail-panel">
                                  <strong>Adresse du rendez-vous</strong>
                                  {chill.address ||
                                    "L’hôte n’a pas encore renseigné l’adresse."}
                                </div>
                              )}
                              {(chill.status === "pending" ||
                                chill.status === "accepted") && (
                                <button
                                  type="button"
                                  className="button button-outline"
                                  onClick={() =>
                                    void openChat(chill.application_id!)
                                  }
                                >
                                  Ouvrir le chat
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              className="button button-gradient"
                              type="button"
                              onClick={() => setApplyId(chill.id)}
                              disabled={busy || chill.taken >= chill.capacity}
                            >
                              {chill.taken >= chill.capacity
                                ? "Complet"
                                : "Demander à participer"}
                            </button>
                          )}
                          <div className="form-actions">
                            <button
                              type="button"
                              className="simple-button"
                              onClick={() =>
                                setReportTarget({ kind: "chill", id: chill.id })
                              }
                            >
                              Signaler
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="app-empty">
                    Aucun chill ne correspond à cette recherche pour le moment.
                    Tu peux proposer le tien.
                  </p>
                )}
              </section>
            )}
            {tab === "create" && (
              <CreateForm
                create={create}
                setCreate={setCreate}
                onSubmit={onCreate}
                busy={busy}
              />
            )}
            {tab === "requests" && (
              <section className="app-panel">
                <h2>Demandes et participations</h2>
                <p>
                  Gère les demandes reçues sur tes chills et suis tes
                  participations.
                </p>
                <h3>Chills organisés</h3>
                {own.length ? (
                  own.map((chill) => (
                    <div className="application-row" key={chill.id}>
                      <div>
                        <strong>{chill.title}</strong>
                        <p>
                          {dateLabel(chill.starts_at)} · {chill.city}
                        </p>
                      </div>
                      {chill.cancelled_at ? (
                        <span className="pill-status rejected">Annulé</span>
                      ) : Date.parse(chill.starts_at) <= dataUpdatedAt ? (
                        <span className="pill-status">Passé</span>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="app-empty">
                    Tu n’as pas encore organisé de chill.
                  </p>
                )}
                <h3>Demandes reçues</h3>
                {received.length ? (
                  received.map((a) => (
                    <div className="application-row" key={a.id}>
                      <div>
                        <strong>{a.pseudo}</strong> · {a.title}
                        <p>{a.note || "Aucun message ajouté."}</p>
                        <span className={`pill-status ${a.status}`}>
                          {ownById.get(a.chill_id)?.cancelled_at
                            ? "Chill annulé"
                            : a.status === "accepted"
                              ? "Acceptée"
                              : a.status === "rejected"
                                ? "Refusée"
                                : "En attente"}
                        </span>
                      </div>
                      <div className="application-actions">
                        {a.status === "pending" &&
                          !ownById.get(a.chill_id)?.cancelled_at &&
                          Date.parse(ownById.get(a.chill_id)?.starts_at ?? "") >
                            dataUpdatedAt && (
                            <>
                              <button
                                disabled={busy}
                                type="button"
                                onClick={() =>
                                  void act(
                                    {
                                      action: "decide",
                                      id: a.id,
                                      status: "accepted",
                                    },
                                    "Demande acceptée.",
                                  )
                                }
                              >
                                Accepter
                              </button>
                              <button
                                disabled={busy}
                                type="button"
                                onClick={() =>
                                  void act(
                                    {
                                      action: "decide",
                                      id: a.id,
                                      status: "rejected",
                                    },
                                    "Demande refusée.",
                                  )
                                }
                              >
                                Refuser
                              </button>
                            </>
                          )}
                        {!ownById.get(a.chill_id)?.cancelled_at &&
                          (a.status === "pending" ||
                            a.status === "accepted") && (
                            <button
                              type="button"
                              onClick={() => void openChat(a.id)}
                            >
                              Ouvrir le chat
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              kind: "member",
                              id: a.applicant_id,
                            })
                          }
                        >
                          Signaler
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Bloquer ${a.pseudo} ?`))
                              void act(
                                { action: "block", id: a.applicant_id },
                                "Membre bloqué.",
                              );
                          }}
                        >
                          Bloquer
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="app-empty">
                    Aucune demande reçue pour le moment.
                  </p>
                )}
                <h3>Mes participations</h3>
                {sent.length ? (
                  sent.map((c) => (
                    <div className="application-row" key={c.id}>
                      <div>
                        <strong>{c.title}</strong>
                        <p>
                          {dateLabel(c.starts_at)} · {c.city}
                        </p>
                        <span className={`pill-status ${c.status ?? ""}`}>
                          {c.cancelled_at
                            ? "Chill annulé"
                            : c.status === "accepted"
                              ? "Acceptée"
                              : c.status === "rejected"
                                ? "Refusée"
                                : "En attente"}
                        </span>
                        {!c.cancelled_at && c.status === "accepted" && (
                          <div className="detail-panel">
                            <strong>Adresse du rendez-vous</strong>
                            {c.address ||
                              "L’hôte n’a pas encore renseigné l’adresse."}
                          </div>
                        )}
                      </div>
                      {!c.cancelled_at &&
                        (c.status === "pending" || c.status === "accepted") &&
                        c.application_id && (
                          <button
                            className="simple-button"
                            type="button"
                            onClick={() => void openChat(c.application_id!)}
                          >
                            Ouvrir le chat
                          </button>
                        )}
                    </div>
                  ))
                ) : (
                  <p className="app-empty">
                    Tu n’as pas encore demandé à participer à un chill.
                  </p>
                )}
              </section>
            )}
            {tab === "messages" && (
              <section className="app-panel">
                <h2>Messages</h2>
                {threads.length === 0 && (
                  <p className="app-empty">
                    Tes discussions apparaissent ici quand tu envoies ou reçois
                    une candidature.
                  </p>
                )}
                {threads.map((thread) => (
                  <button
                    className="thread-row"
                    type="button"
                    key={thread.id}
                    onClick={() => openChat(thread.id)}
                  >
                    <span className="thread-avatar" aria-hidden="true">
                      {thread.person.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="thread-copy">
                      <strong>{thread.person}</strong>
                      <small>{thread.title}</small>
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                ))}
              </section>
            )}
            {tab === "members" && (
              <section>
                <div className="app-panel" style={{ marginBottom: 15 }}>
                  <h2>La communauté</h2>
                  <p>
                    Découvre les membres ayant déclaré avoir au moins 18 ans.
                  </p>
                </div>
                {data.members.filter((m) => m.id !== data.account?.id)
                  .length ? (
                  <div className="app-grid">
                    {data.members
                      .filter((m) => m.id !== data.account?.id)
                      .map((m) => (
                        <article className="member-card" key={m.id}>
                          <div className="avatar" aria-hidden="true">
                            {m.pseudo?.[0]?.toUpperCase() || "•"}
                          </div>
                          <h3>
                            {m.pseudo}, {m.age}
                          </h3>
                          <small>{m.city || "Ville non indiquée"}</small>
                          <p>
                            {m.bio ||
                              "Ce membre n’a pas encore ajouté de présentation."}
                          </p>
                          <div className="application-actions">
                            <button
                              type="button"
                              onClick={() =>
                                setReportTarget({ kind: "member", id: m.id })
                              }
                            >
                              Signaler
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (window.confirm(`Bloquer ${m.pseudo} ?`))
                                  void act(
                                    { action: "block", id: m.id },
                                    "Membre bloqué.",
                                  );
                              }}
                            >
                              Bloquer
                            </button>
                          </div>
                        </article>
                      ))}
                  </div>
                ) : (
                  <p className="app-empty">
                    Aucun autre profil à découvrir pour le moment.
                  </p>
                )}
              </section>
            )}
            {tab === "profile" && (
              <section className="app-panel">
                <h2>Mon profil</h2>
                <p>
                  Ces informations sont visibles par les autres membres. Ta date
                  de naissance n’est pas affichée.
                </p>
                <form className="form-grid" onSubmit={onProfile}>
                  <label className="field">
                    Pseudo
                    <input
                      required
                      minLength={2}
                      maxLength={32}
                      value={profile.pseudo}
                      onChange={(e) =>
                        setProfile({ ...profile, pseudo: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    Ville
                    <input
                      required
                      maxLength={60}
                      value={profile.city}
                      onChange={(e) =>
                        setProfile({ ...profile, city: e.target.value })
                      }
                    />
                  </label>
                  <label className="field field-full">
                    Présentation
                    <textarea
                      maxLength={400}
                      value={profile.bio}
                      onChange={(e) =>
                        setProfile({ ...profile, bio: e.target.value })
                      }
                    />
                  </label>
                  <div className="form-actions field-full">
                    <button
                      className="button button-gradient"
                      disabled={busy}
                      type="submit"
                    >
                      Enregistrer
                    </button>
                  </div>
                </form>
                <div className="form-actions">
                  <a
                    className="simple-button"
                    href="/api/pulse?export=1"
                    download
                  >
                    Exporter mes données
                  </a>
                  <a className="simple-button" href="/confidentialite">
                    Confidentialité
                  </a>
                </div>
                <div className="danger-zone">
                  <h3>Supprimer mon compte</h3>
                  <p>
                    Cette action supprime définitivement les données associées à
                    ton profil PulseGay.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onDelete()}
                    disabled={busy}
                  >
                    Supprimer mon compte
                  </button>
                </div>
              </section>
            )}
          </>
        )}
        {data.account && data.notifications.length > 0 && (
          <section className="app-panel" style={{ marginTop: 18 }}>
            <h2>Notifications</h2>
            {data.notifications.map((n, i) => (
              <div className="notice-row" key={n.id ?? i}>
                <p>
                  {n.cancelled_at
                    ? "Chill annulé : "
                    : n.status === "accepted"
                      ? "Demande acceptée : "
                      : n.status === "rejected"
                        ? "Demande refusée : "
                        : "Chill : "}
                  {n.title ?? "sans titre"}
                </p>
                <small>
                  {n.cancelled_at
                    ? dateLabel(n.cancelled_at)
                    : n.decided_at
                      ? dateLabel(n.decided_at)
                      : ""}
                </small>
              </div>
            ))}
          </section>
        )}
      </main>
      {data.account && (
        <nav className="app-bottom-nav" aria-label="Navigation mobile">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              aria-pressed={tab === key}
              type="button"
              onClick={() => {
                setTab(key);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {applyId && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setApplyId(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fermer"
              onClick={() => setApplyId(null)}
            >
              ×
            </button>
            <h2 id="apply-title">Rejoindre ce chill</h2>
            <p>
              Présente-toi brièvement à l’hôte. Il décidera d’accepter ou non ta
              demande.
            </p>
            <form onSubmit={onApply}>
              <label className="field">
                Message à l’hôte
                <textarea
                  required
                  minLength={2}
                  maxLength={500}
                  value={applyNote}
                  onChange={(e) => setApplyNote(e.target.value)}
                  placeholder="Quelques mots sur toi"
                />
              </label>
              <div className="form-actions">
                <button
                  className="button button-gradient"
                  type="submit"
                  disabled={busy}
                >
                  Envoyer ma demande
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {selectedChat && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setSelectedChat(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fermer"
              onClick={() => setSelectedChat(null)}
            >
              ×
            </button>
            <h2 id="chat-title">Chat du chill</h2>
            <p>{selected?.title || "Discussion privée"}</p>
            {!canChat ? (
              <p className="app-empty">Ce chat n’est pas disponible.</p>
            ) : (
              <>
                <div className="chat-box">
                  <div className="chat-messages" aria-live="polite">
                    {messages.length ? (
                      messages.map((m) => (
                        <div
                          className={`chat-bubble ${m.sender_id === data.account?.id ? "mine" : ""}`}
                          key={m.id}
                        >
                          {m.body}
                          <small>{dateLabel(m.created_at)}</small>
                          {m.sender_id !== data.account?.id && (
                            <button
                              className="chat-report"
                              type="button"
                              onClick={() =>
                                setReportTarget({ kind: "message", id: m.id })
                              }
                            >
                              Signaler
                            </button>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="app-empty">Aucun message pour le moment.</p>
                    )}
                  </div>
                  <form className="chat-send" onSubmit={onSend}>
                    <input
                      aria-label="Votre message"
                      maxLength={1000}
                      value={chatBody}
                      onChange={(e) => setChatBody(e.target.value)}
                      placeholder="Écrire un message…"
                    />
                    <button type="submit" disabled={busy || !chatBody.trim()}>
                      Envoyer
                    </button>
                  </form>
                </div>
                {selectedStatus === "accepted" && (
                  <div className="detail-panel">
                    <strong>Adresse réservée aux participants acceptés</strong>
                    {selected?.address ||
                      "L’hôte n’a pas encore renseigné l’adresse."}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {reportTarget && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setReportTarget(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fermer"
              onClick={() => setReportTarget(null)}
            >
              ×
            </button>
            <h2 id="report-title">Signaler un problème</h2>
            <p>
              Explique ce qui te préoccupe. Le signalement sera transmis à
              l’équipe.
            </p>
            <form onSubmit={onReport}>
              <label className="field">
                Motif
                <textarea
                  required
                  maxLength={1000}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                />
              </label>
              <div className="form-actions">
                <button
                  className="button button-gradient"
                  type="submit"
                  disabled={busy}
                >
                  Envoyer le signalement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Onboarding({
  profile,
  setProfile,
  onSubmit,
  busy,
}: {
  profile: {
    pseudo: string;
    bio: string;
    city: string;
    birthdate: string;
    consent: boolean;
  };
  setProfile: (p: {
    pseudo: string;
    bio: string;
    city: string;
    birthdate: string;
    consent: boolean;
  }) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <section className="app-panel">
      <h2>Commence par te présenter</h2>
      <p>
        Ton profil sera visible par les autres membres. PulseGay est réservé aux
        personnes majeures.
      </p>
      <form onSubmit={onSubmit} className="form-grid">
        <label className="field">
          Pseudo
          <input
            required
            minLength={2}
            maxLength={32}
            value={profile.pseudo}
            onChange={(e) => setProfile({ ...profile, pseudo: e.target.value })}
          />
        </label>
        <label className="field">
          Ville
          <input
            required
            maxLength={60}
            value={profile.city}
            onChange={(e) => setProfile({ ...profile, city: e.target.value })}
          />
        </label>
        <label className="field field-full">
          Quelques mots sur toi
          <textarea
            maxLength={400}
            value={profile.bio}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            placeholder="Tes envies de sorties, ce que tu aimes partager…"
          />
        </label>
        <label className="field">
          Date de naissance
          <input
            required
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            value={profile.birthdate}
            onChange={(e) =>
              setProfile({ ...profile, birthdate: e.target.value })
            }
          />
        </label>
        <label className="consent-label field-full">
          <input
            required
            type="checkbox"
            checked={profile.consent}
            onChange={(e) =>
              setProfile({ ...profile, consent: e.target.checked })
            }
          />
          <span>
            Je consens librement au traitement de mon profil et de mon
            appartenance à une communauté gay et bi pour utiliser PulseGay. Je
            confirme avoir au moins 18 ans.{" "}
            <a
              href="/confidentialite"
              target="_blank"
              rel="noopener noreferrer"
            >
              Lire la politique de confidentialité
            </a>
            .
          </span>
        </label>
        <div className="form-actions field-full">
          <button
            className="button button-gradient"
            disabled={busy}
            type="submit"
          >
            Créer mon profil
          </button>
        </div>
      </form>
    </section>
  );
}

function CreateForm({
  create,
  setCreate,
  onSubmit,
  busy,
}: {
  create: {
    title: string;
    description: string;
    category: string;
    city: string;
    district: string;
    starts_at: string;
    capacity: string;
    address: string;
  };
  setCreate: (c: {
    title: string;
    description: string;
    category: string;
    city: string;
    district: string;
    starts_at: string;
    capacity: string;
    address: string;
  }) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <section className="app-panel">
      <h2>Proposer un chill</h2>
      <p>
        Donne assez de détails pour que les membres sachent à quoi s’attendre.
        L’adresse exacte reste réservée aux participants acceptés.
      </p>
      <form className="form-grid" onSubmit={onSubmit}>
        <label className="field field-full">
          Titre
          <input
            required
            minLength={3}
            maxLength={90}
            value={create.title}
            onChange={(e) => setCreate({ ...create, title: e.target.value })}
            placeholder="Ex. Un verre après le travail"
          />
        </label>
        <label className="field field-full">
          Description
          <textarea
            required
            minLength={5}
            maxLength={2000}
            value={create.description}
            onChange={(e) =>
              setCreate({ ...create, description: e.target.value })
            }
            placeholder="L’ambiance, le programme, les infos utiles…"
          />
        </label>
        <label className="field">
          Catégorie
          <select
            value={create.category}
            onChange={(e) => setCreate({ ...create, category: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Nombre de places
          <input
            required
            type="number"
            min="1"
            max="150"
            value={create.capacity}
            onChange={(e) => setCreate({ ...create, capacity: e.target.value })}
          />
        </label>
        <label className="field">
          Ville
          <input
            required
            maxLength={60}
            value={create.city}
            onChange={(e) => setCreate({ ...create, city: e.target.value })}
          />
        </label>
        <label className="field">
          Quartier
          <input
            maxLength={70}
            value={create.district}
            onChange={(e) => setCreate({ ...create, district: e.target.value })}
          />
        </label>
        <label className="field">
          Date et heure
          <input
            required
            type="datetime-local"
            value={create.starts_at}
            onChange={(e) =>
              setCreate({ ...create, starts_at: e.target.value })
            }
          />
        </label>
        <label className="field">
          Adresse exacte (privée)
          <input
            maxLength={240}
            value={create.address}
            onChange={(e) => setCreate({ ...create, address: e.target.value })}
          />
        </label>
        <div className="form-actions field-full">
          <button
            className="button button-gradient"
            type="submit"
            disabled={busy}
          >
            Publier le chill
          </button>
        </div>
      </form>
    </section>
  );
}

export { PulseApp };
