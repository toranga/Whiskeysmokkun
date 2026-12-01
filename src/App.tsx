import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { LIVE_DATES, LIVE_HOST_PASSWORD } from "./constants";
import {
  discordLoginEnabled,
  signOutDiscord,
  startDiscordLogin,
  tryCompleteDiscordLogin,
} from "./discordAuth";
import { generatePassword, newId } from "./passwords";
import {
  formatDiscordNudge,
  missingTasters,
  tastingDate,
} from "./reminders";
import { scoreReview } from "./scoring";
import {
  createStore,
  nightOf,
  readSession,
  resetPrufa,
  updateNight,
  writeSession,
  type StoreApi,
} from "./store";
import type {
  Bundle,
  DayPour,
  Member,
  NightId,
  Review,
  Session,
} from "./types";
import bannerDesktop from "./assets/banner-desktop.png";
import bannerMobile from "./assets/banner-mobile.png";
import "./App.css";

const store: StoreApi = createStore();

function memberById(members: Member[], id: string) {
  return members.find((m) => m.id === id);
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell forcedNight="live" />} />
      <Route path="/test" element={<AppShell forcedNight="prufa" />} />
      <Route path="/test/" element={<AppShell forcedNight="prufa" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function AppShell({ forcedNight }: { forcedNight: NightId }) {
  const navigate = useNavigate();
  const [bundle, setBundle] = useState<Bundle>(() => store.getBundle());
  const [session, setSession] = useState<Session | null>(() => readSession());
  const [tab, setTab] = useState<"smakka" | "stjorna">("smakka");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [discordBusy, setDiscordBusy] = useState(false);

  useEffect(() => store.subscribe(setBundle), []);

  // Keep night mode aligned with URL (/ = Live, /test = Prufa)
  useEffect(() => {
    const current = store.getBundle();
    if (current.currentNight === forcedNight) return;
    writeSession(null);
    setSession(null);
    void store.setBundle({ ...current, currentNight: forcedNight });
  }, [forcedNight]);

  const save = async (next: Bundle) => {
    await store.setBundle(next);
    setBundle(next);
  };

  const night = nightOf(bundle);
  const me = session
    ? memberById(night.members, session.memberId)
    : undefined;

  // Drop stale session if night/member mismatch
  useEffect(() => {
    if (!session) return;
    const n = bundle.nights[session.nightId];
    const m = n?.members.find((x) => x.id === session.memberId);
    if (!m || session.nightId !== bundle.currentNight) {
      writeSession(null);
      setSession(null);
    }
  }, [bundle, session]);

  // Finish Discord OAuth after redirect (or restore linked Discord session)
  useEffect(() => {
    if (!discordLoginEnabled()) return;
    if (session) return;
    let cancelled = false;
    void (async () => {
      try {
        setDiscordBusy(true);
        const member = await tryCompleteDiscordLogin(
          store.getBundle(),
          forcedNight,
          save,
        );
        if (cancelled || !member) return;
        const s: Session = {
          memberId: member.id,
          nightId: forcedNight,
        };
        writeSession(s);
        setSession(s);
        setLoginError("");
      } catch (err) {
        if (!cancelled) {
          setLoginError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setDiscordBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [forcedNight]);

  const login = () => {
    setLoginError("");
    const m = night.members.find(
      (x) =>
        x.name.toLowerCase() === name.trim().toLowerCase() &&
        x.password === password.trim(),
    );
    if (!m) {
      setLoginError("Rangur aðgangur. Athugaðu nafn og lykilorð.");
      return;
    }
    const s: Session = { memberId: m.id, nightId: bundle.currentNight };
    writeSession(s);
    setSession(s);
    setPassword("");
  };

  const loginWithDiscord = async () => {
    setLoginError("");
    setDiscordBusy(true);
    try {
      await startDiscordLogin(forcedNight);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : String(err));
      setDiscordBusy(false);
    }
  };

  const logout = () => {
    writeSession(null);
    setSession(null);
    void signOutDiscord();
  };

  if (!me) {
    return (
      <Shell bundle={bundle}>
        <section className="panel login">
          <p className="lede">
            {forcedNight === "prufa"
              ? "Prufusíða Viskímanna — æfðu gisk og stjórnun áður en Live byrjar."
              : "Desemberdagatal Viskímanna — giskaðu á innihaldið í Drammglasi dagsins."}
          </p>
          {discordLoginEnabled() ? (
            <>
              <button
                type="button"
                className="btn primary discord-login"
                disabled={discordBusy}
                onClick={() => void loginWithDiscord()}
              >
                {discordBusy ? "Athuga Discord…" : "Skrá inn með Discord"}
              </button>
              <p className="hint">
                Aðgangur er bundinn Discord-server Viskímanna — ekkert
                lykilorð þarf.
              </p>
            </>
          ) : (
            <p className="hint">
              Discord-innskráning virkjast þegar{" "}
              <code>VITE_DISCORD_GUILD_ID</code> er sett og Discord provider er
              virkur í Supabase Auth.
            </p>
          )}
          {loginError && <p className="error">{loginError}</p>}
          <details className="password-fallback">
            <summary>Stjórnandi / lykilorð</summary>
            <label>
              Nafn
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="username"
              />
            </label>
            <label>
              Lykilorð
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                onKeyDown={(e) => e.key === "Enter" && login()}
              />
            </label>
            <button type="button" className="btn" onClick={login}>
              Skrá inn með lykilorði
            </button>
            {night.members.length === 0 && (
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  const host = {
                    id: newId(),
                    name: name.trim() || "Stjóri",
                    password:
                      night.id === "live"
                        ? LIVE_HOST_PASSWORD
                        : password.trim() || generatePassword(),
                    isSuperuser: true,
                  };
                  const next = updateNight(bundle, night.id, (n) => ({
                    ...n,
                    members: [host],
                  }));
                  await save(next);
                  const s = {
                    memberId: host.id,
                    nightId: bundle.currentNight,
                  };
                  writeSession(s);
                  setSession(s);
                  setPassword(host.password);
                }}
              >
                Stofna stjóra fyrir þetta umhverfi
              </button>
            )}
          </details>
          {forcedNight === "prufa" && (
            <p className="hint">
              Live-síða:{" "}
              <a href={`${import.meta.env.BASE_URL}`}>opna Live</a>
            </p>
          )}
        </section>
      </Shell>
    );
  }

  return (
    <Shell
      bundle={bundle}
      me={me}
      onLogout={logout}
    >
      <nav className="tabs" aria-label="Flakar">
        <button
          type="button"
          className={tab === "smakka" ? "active" : ""}
          onClick={() => setTab("smakka")}
        >
          Smakka
        </button>
        {me.isSuperuser && (
          <button
            type="button"
            className={tab === "stjorna" ? "active" : ""}
            onClick={() => setTab("stjorna")}
          >
            Stjórna
          </button>
        )}
      </nav>

      {tab === "smakka" ? (
        <Smakka
          bundle={bundle}
          me={me}
          onSave={save}
        />
      ) : (
        <Stjorna
          bundle={bundle}
          onSave={save}
          onSwitchNight={(id) => {
            writeSession(null);
            setSession(null);
            void save({ ...bundle, currentNight: id }).then(() => {
              navigate(id === "prufa" ? "/test" : "/");
            });
          }}
        />
      )}
    </Shell>
  );
}

function Shell({
  bundle,
  me,
  onLogout,
  children,
}: {
  bundle: Bundle;
  me?: Member;
  onLogout?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="app">
      <div className="bg" aria-hidden />
      <header className="top">
        <h1 className="brand-banner">
          <picture>
            <source media="(min-width: 640px)" srcSet={bannerDesktop} />
            <img
              src={bannerMobile}
              alt="Viskímenn — Aðventudagatal"
              width={1200}
              height={400}
            />
          </picture>
        </h1>
        <div className="top-meta">
          {bundle.currentNight === "prufa" && (
            <span className="badge">PRUFA</span>
          )}
          {me && (
            <button type="button" className="linkish" onClick={onLogout}>
              {me.name} · Útskrá
            </button>
          )}
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}

function Smakka({
  bundle,
  me,
  onSave,
}: {
  bundle: Bundle;
  me: Member;
  onSave: (b: Bundle) => Promise<void>;
}) {
  const night = nightOf(bundle);
  const openDays = night.days.filter((d) => d.open);
  const active =
    night.days.find((d) => d.date === night.activeDate) ??
    openDays[0] ??
    null;

  const [draft, setDraft] = useState<Review>(() => emptyReview());
  const myReview =
    active && night.reviews[String(active.date)]?.[me.id];

  useEffect(() => {
    if (myReview) setDraft(myReview);
    else setDraft(emptyReview());
  }, [active?.date, myReview]);

  const peers = useMemo(() => {
    if (!active || !myReview) return [];
    const map = night.reviews[String(active.date)] ?? {};
    return Object.entries(map)
      .filter(([id]) => id !== me.id)
      .map(([id, r]) => ({
        member: memberById(night.members, id),
        review: r,
      }));
  }, [active, myReview, night, me.id]);

  const submit = async () => {
    if (!active) return;
    const key = String(active.date);
    const review: Review = {
      ...draft,
      submittedAt: new Date().toISOString(),
    };
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        reviews: {
          ...n.reviews,
          [key]: { ...(n.reviews[key] ?? {}), [me.id]: review },
        },
      })),
    );
  };

  if (night.finaleRevealed) {
    return (
      <FinaleView bundle={bundle} me={me} onSave={onSave} />
    );
  }

  return (
    <section className="stack">
      <div className="day-pills">
        {night.days.map((d) => (
          <button
            key={d.date}
            type="button"
            className={
              "pill" +
              (d.date === active?.date ? " on" : "") +
              (d.open ? " open" : "")
            }
            disabled={!d.open}
            onClick={() =>
              onSave(
                updateNight(bundle, night.id, (n) => ({
                  ...n,
                  activeDate: d.date,
                })),
              )
            }
          >
            {d.date}.
          </button>
        ))}
      </div>

      {!active ? (
        <p className="lede">Enginn dagur er opinn enn. Stjóri opnar Drammglös.</p>
      ) : (
        <>
          <h2 className="h2">Dagur {active.date}</h2>
          <div className="form-grid">
            <label>
              Brugghús
              <input
                value={draft.distillery}
                onChange={(e) =>
                  setDraft({ ...draft, distillery: e.target.value })
                }
                disabled={Boolean(myReview)}
              />
            </label>
            <label>
              Aldur
              <input
                value={draft.age}
                onChange={(e) => setDraft({ ...draft, age: e.target.value })}
                placeholder="t.d. 12 eða NAS"
                disabled={Boolean(myReview)}
              />
            </label>
            <label>
              Styrkur %
              <input
                value={draft.strength}
                onChange={(e) =>
                  setDraft({ ...draft, strength: e.target.value })
                }
                disabled={Boolean(myReview)}
              />
            </label>
            <label>
              DagatalsMeðlimur
              <select
                value={draft.contributorId}
                onChange={(e) =>
                  setDraft({ ...draft, contributorId: e.target.value })
                }
                disabled={Boolean(myReview)}
              >
                <option value="">— velja —</option>
                {night.members
                  .filter((m) => !m.isSuperuser)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="full">
              Bragðnótur
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                disabled={Boolean(myReview)}
              />
            </label>
          </div>
          {!myReview ? (
            <button type="button" className="btn primary sticky" onClick={submit}>
              Senda gisk
            </button>
          ) : (
            <p className="ok">Gisk skráð — hér koma félagar jafnóðum.</p>
          )}

          {myReview && (
            <div className="peers">
              <h3>Félagar</h3>
              {peers.length === 0 && (
                <p className="hint">Engin önnur gisk enn.</p>
              )}
              {peers.map(({ member, review }) => (
                <article key={member?.id ?? review.submittedAt} className="peer">
                  <h4>{member?.name ?? "?"}</h4>
                  <p>
                    {review.distillery} · {review.age} · {review.strength}%
                  </p>
                  <p>
                    DagatalsMeðlimur:{" "}
                    {memberById(night.members, review.contributorId)?.name ??
                      "—"}
                  </p>
                  <p className="notes">{review.notes}</p>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function emptyReview(): Review {
  return {
    distillery: "",
    age: "",
    strength: "",
    notes: "",
    contributorId: "",
    submittedAt: "",
  };
}

function FinaleView({
  bundle,
  me,
  onSave,
}: {
  bundle: Bundle;
  me: Member;
  onSave: (b: Bundle) => Promise<void>;
}) {
  const night = nightOf(bundle);

  const toggleNote = async (date: number, on: boolean) => {
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        notesSelfScore: {
          ...n.notesSelfScore,
          [me.id]: {
            ...(n.notesSelfScore[me.id] ?? {}),
            [String(date)]: on,
          },
        },
      })),
    );
  };

  const board = night.members
    .map((m) => {
      let total = 0;
      for (const day of night.days) {
        const r = night.reviews[String(day.date)]?.[m.id];
        if (!r) continue;
        const notesOn = Boolean(night.notesSelfScore[m.id]?.[String(day.date)]);
        total += scoreReview(r, day, notesOn).total;
      }
      return { member: m, total };
    })
    .sort((a, b) => b.total - a.total);

  return (
    <section className="stack">
      <h2 className="h2">Úrslit — stóra finalið</h2>
      <p className="lede">
        Skoðaðu flöskulinka, berðu saman nótur og merktu +1 fyrir hvern dag sem
        þú náðir nótunum.
      </p>

      {night.days.map((day) => {
        const r = night.reviews[String(day.date)]?.[me.id];
        const notesOn = Boolean(
          night.notesSelfScore[me.id]?.[String(day.date)],
        );
        const score = r ? scoreReview(r, day, notesOn) : null;
        const contributor = memberById(night.members, day.contributorId);
        return (
          <article key={day.date} className="reveal-card">
            <h3>Dagur {day.date}</h3>
            <p>
              <strong>{day.trueDistillery}</strong> · {day.trueAge} ·{" "}
              {day.trueStrength}%
            </p>
            <p>DagatalsMeðlimur: {contributor?.name ?? "—"}</p>
            {day.bottleUrl && (
              <p>
                <a href={day.bottleUrl} target="_blank" rel="noreferrer">
                  Opna flöskusíðu
                </a>
              </p>
            )}
            {score && (
              <p className="hint">
                Sjálfvirk stig: {score.total - score.notes} · Nótur:{" "}
                {score.notes}
              </p>
            )}
            <label className="check">
              <input
                type="checkbox"
                checked={notesOn}
                onChange={(e) => toggleNote(day.date, e.target.checked)}
              />
              Ég fékk nóturnar réttar (+1)
            </label>
          </article>
        );
      })}

      <h3>Stigatafla</h3>
      <ol className="board">
        {board.map((row, i) => (
          <li key={row.member.id}>
            <span>
              {i + 1}. {row.member.name}
            </span>
            <strong>{row.total}</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Stjorna({
  bundle,
  onSave,
  onSwitchNight,
}: {
  bundle: Bundle;
  onSave: (b: Bundle) => Promise<void>;
  onSwitchNight: (id: NightId) => void;
}) {
  const night = nightOf(bundle);
  const [newName, setNewName] = useState("");
  const [nudgeStatus, setNudgeStatus] = useState("");
  const activeTasting = tastingDate(night);
  const missing =
    activeTasting == null ? [] : missingTasters(night, activeTasting);
  const reminders = night.discordReminders ?? {
    enabled: false,
    hour: 18,
  };

  const addMember = async () => {
    const n = newName.trim();
    if (!n) return;
    const member: Member = {
      id: newId(),
      name: n,
      password: generatePassword(),
      isSuperuser: false,
    };
    await onSave(
      updateNight(bundle, night.id, (nightState) => ({
        ...nightState,
        members: [...nightState.members, member],
      })),
    );
    setNewName("");
  };

  const ensureHost = async () => {
    if (night.members.some((m) => m.isSuperuser)) return;
    const host: Member = {
      id: newId(),
      name: "Stjóri",
      password:
        night.id === "live" ? LIVE_HOST_PASSWORD : generatePassword(),
      isSuperuser: true,
    };
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        members: [host, ...n.members],
      })),
    );
  };

  const updateDay = async (date: number, patch: Partial<DayPour>) => {
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        days: n.days.map((d) => (d.date === date ? { ...d, ...patch } : d)),
      })),
    );
  };

  const regenPassword = async (id: string) => {
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        members: n.members.map((m) =>
          m.id === id ? { ...m, password: generatePassword() } : m,
        ),
      })),
    );
  };

  const setDiscordId = async (id: string, discordId: string) => {
    const cleaned = discordId.replace(/\D/g, "");
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        members: n.members.map((m) =>
          m.id === id
            ? { ...m, discordId: cleaned || undefined }
            : m,
        ),
      })),
    );
  };

  const setSuperuser = async (id: string, isSuperuser: boolean) => {
    if (!isSuperuser) {
      const hosts = night.members.filter((m) => m.isSuperuser);
      if (hosts.length <= 1 && hosts[0]?.id === id) {
        setNudgeStatus("Verður að vera a.m.k. einn stjóri.");
        return;
      }
    }
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        members: n.members.map((m) =>
          m.id === id ? { ...m, isSuperuser } : m,
        ),
      })),
    );
  };

  const setReminders = async (patch: Partial<typeof reminders>) => {
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        discordReminders: { ...reminders, ...patch },
      })),
    );
  };

  const requestNudge = async () => {
    if (activeTasting == null) {
      setNudgeStatus("Enginn virkur dagur.");
      return;
    }
    if (missing.length === 0) {
      setNudgeStatus("Allir hafa skráð smakk.");
      return;
    }
    await onSave(
      updateNight(bundle, night.id, (n) => ({
        ...n,
        discordNudge: {
          requestedAt: new Date().toISOString(),
          date: activeTasting,
        },
      })),
    );
    setNudgeStatus(
      "Áminning sett í bið — botinn sendir DM innan ~10 mín (ef DISCORD_BOT_TOKEN er stillt).",
    );
  };

  const copyNudge = async () => {
    if (activeTasting == null || missing.length === 0) return;
    const text = formatDiscordNudge(night.id, activeTasting, missing);
    try {
      await navigator.clipboard.writeText(text);
      setNudgeStatus("Discord-skilaboð afrituð.");
    } catch {
      setNudgeStatus(text);
    }
  };

  return (
    <section className="stack">
      <h2 className="h2">Stjórnborð</h2>

      <div className="switch">
        <span>Umhverfi</span>
        <button
          type="button"
          className={bundle.currentNight === "prufa" ? "active" : ""}
          onClick={() => onSwitchNight("prufa")}
        >
          Prufa (/test)
        </button>
        <button
          type="button"
          className={bundle.currentNight === "live" ? "active" : ""}
          onClick={() => onSwitchNight("live")}
        >
          Live
        </button>
      </div>
      <p className="hint">
        Prufa: <code>/Whiskeysmokkun/test/</code> · Live:{" "}
        <code>/Whiskeysmokkun/</code>
      </p>

      {bundle.currentNight === "prufa" && (
        <button
          type="button"
          className="btn"
          onClick={() => onSave(resetPrufa(bundle))}
        >
          Endurstilla prufugögn
        </button>
      )}

      {!night.members.some((m) => m.isSuperuser) && (
        <button type="button" className="btn primary" onClick={ensureHost}>
          Búa til stjóra
        </button>
      )}

      <h3>Meðlimir</h3>
      <p className="hint">
        Listinn er meðlimir <em>dagatalsins</em>, ekki sjálfkrafa allur Discord
        serverinn. Á Prufu eru Anna/Björn/… dæmigögn. Discord-notendur bætast
        við þegar þeir skrá sig inn, eða þegar þú sækir server-listann hér
        fyrir neðan (bot worker, ~10 mín / Run workflow).
      </p>
      <div className="row">
        <button
          type="button"
          className="btn primary"
          onClick={async () => {
            await onSave(
              updateNight(bundle, night.id, (n) => ({
                ...n,
                discordMemberSync: {
                  requestedAt: new Date().toISOString(),
                },
              })),
            );
            setNudgeStatus(
              "Discord-listi settur í bið — bot sækir meðlimi innan ~10 mín (þarf Server Members Intent + DISCORD_BOT_TOKEN). Eða keyrðu Actions → Discord tasting reminders (mode: sync).",
            );
          }}
        >
          Sækja meðlimi af Discord-server
        </button>
      </div>
      {night.discordMemberSync && (
        <p className="hint">
          Bið eftir sync frá{" "}
          {new Date(night.discordMemberSync.requestedAt).toLocaleString("is-IS")}
          .
        </p>
      )}
      <div className="row">
        <input
          placeholder="Nafn"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button type="button" className="btn" onClick={addMember}>
          Bæta við + lykilorð
        </button>
      </div>
      <p className="hint">
        Til að gera Discord-notanda að stjóra: smelltu{" "}
        <strong>Gerðu að stjóra</strong>, eða settu Discord ID á núverandi
        stjóra.
      </p>
      <ul className="member-list">
        {night.members.map((m) => (
          <li key={m.id} className="member-row">
            <div className="member-main">
              <strong>
                {m.name}
                {m.isSuperuser ? " (stjóri)" : ""}
              </strong>
              <code>{m.password}</code>
              <label className="discord-id">
                Discord ID
                <input
                  inputMode="numeric"
                  placeholder="t.d. 123456789012345678"
                  defaultValue={m.discordId ?? ""}
                  key={`${m.id}-${m.discordId ?? ""}`}
                  onBlur={(e) => {
                    const next = e.target.value.replace(/\D/g, "");
                    if (next === (m.discordId ?? "")) return;
                    void setDiscordId(m.id, next);
                  }}
                />
              </label>
            </div>
            <div className="member-actions">
              {m.isSuperuser ? (
                <button
                  type="button"
                  className="linkish"
                  onClick={() => void setSuperuser(m.id, false)}
                >
                  Fjarlægja stjóra
                </button>
              ) : (
                <button
                  type="button"
                  className="linkish"
                  onClick={() => void setSuperuser(m.id, true)}
                >
                  Gerðu að stjóra
                </button>
              )}
              {!m.isSuperuser && (
                <button
                  type="button"
                  className="linkish"
                  onClick={() => regenPassword(m.id)}
                >
                  Nýtt lykilorð
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <h3>Discord áminningar (bot DM)</h3>
      <p className="hint">
        Botinn sendir einkaskilaboð til þeirra sem hafa ekki skráð smakk.
        Settu Discord ID á hvern meðlim (Discord → Settings → Advanced →
        Developer Mode → hægri smelltu á notanda → Copy User ID). Botinn þarf
        að vera á sama server og meðlimirnir, og þeir þurfa að leyfa DM frá
        server-meðlimum. Repo secret: <code>DISCORD_BOT_TOKEN</code>.
      </p>
      {activeTasting == null ? (
        <p className="lede">Enginn virkur/opinn dagur.</p>
      ) : (
        <>
          <p className="lede">
            Dagur {activeTasting}:{" "}
            {missing.length === 0
              ? "allir hafa skráð smakk."
              : `${missing.length} án smakks.`}
          </p>
          {missing.length > 0 && (
            <ul className="missing-list">
              {missing.map((m) => (
                <li key={m.id}>
                  {m.name}
                  {m.discordId ? (
                    <span className="ok-tag">Discord</span>
                  ) : (
                    <span className="warn-tag">vantar Discord ID</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="row">
            <button
              type="button"
              className="btn primary"
              onClick={() => void requestNudge()}
              disabled={missing.length === 0}
            >
              Senda Discord áminningu núna
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void copyNudge()}
              disabled={missing.length === 0}
            >
              Afrita skilaboð
            </button>
          </div>
          {night.discordNudge && (
            <p className="hint">
              Biðáminning frá{" "}
              {new Date(night.discordNudge.requestedAt).toLocaleString("is-IS")}{" "}
              (dagur {night.discordNudge.date}).
            </p>
          )}
          {nudgeStatus && <p className="hint">{nudgeStatus}</p>}
        </>
      )}

      <div className="form-grid reminder-grid">
        <label className="check full">
          <input
            type="checkbox"
            checked={reminders.enabled}
            onChange={(e) => void setReminders({ enabled: e.target.checked })}
          />
          Sjálfvirk Discord áminning daglega
        </label>
        <label>
          Klukkustund (Ísland)
          <select
            value={reminders.hour}
            onChange={(e) =>
              void setReminders({ hour: Number(e.target.value) })
            }
            disabled={!reminders.enabled}
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </label>
      </div>

      <h3>Dagar / Drammglös</h3>
      {night.days.map((day) => (
        <details key={day.date} className="day-edit">
          <summary>
            Dagur {day.date}
            {day.open ? " · opið" : ""}
            {day.trueDistillery ? ` · ${day.trueDistillery}` : ""}
          </summary>
          <div className="form-grid">
            <label className="check full">
              <input
                type="checkbox"
                checked={day.open}
                onChange={(e) => updateDay(day.date, { open: e.target.checked })}
              />
              Opið til að giska
            </label>
            <label>
              DagatalsMeðlimur
              <select
                value={day.contributorId}
                onChange={(e) =>
                  updateDay(day.date, { contributorId: e.target.value })
                }
              >
                <option value="">—</option>
                {night.members
                  .filter((m) => !m.isSuperuser)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="full">
              Vefslóð flösku
              <input
                value={day.bottleUrl}
                onChange={(e) =>
                  updateDay(day.date, { bottleUrl: e.target.value })
                }
                placeholder="https://…"
              />
            </label>
            <label>
              Brugghús (satt)
              <input
                value={day.trueDistillery}
                onChange={(e) =>
                  updateDay(day.date, { trueDistillery: e.target.value })
                }
              />
            </label>
            <label>
              Aldur
              <input
                value={day.trueAge}
                onChange={(e) => updateDay(day.date, { trueAge: e.target.value })}
              />
            </label>
            <label>
              Styrkur
              <input
                value={day.trueStrength}
                onChange={(e) =>
                  updateDay(day.date, { trueStrength: e.target.value })
                }
              />
            </label>
            <button
              type="button"
              className="btn"
              onClick={() =>
                onSave(
                  updateNight(bundle, night.id, (n) => ({
                    ...n,
                    activeDate: day.date,
                    days: n.days.map((d) =>
                      d.date === day.date ? { ...d, open: true } : d,
                    ),
                  })),
                )
              }
            >
              Setja sem virkan dag
            </button>
          </div>
        </details>
      ))}

      {bundle.currentNight === "live" &&
        night.days.length !== LIVE_DATES.length && (
          <p className="error">Live ætti að hafa 16 daga.</p>
        )}

      <h3>Finale</h3>
      <button
        type="button"
        className="btn primary"
        onClick={() =>
          onSave(
            updateNight(bundle, night.id, (n) => ({
              ...n,
              finaleRevealed: true,
            })),
          )
        }
      >
        Opna stóra finalið (allar flöskur)
      </button>
      {night.finaleRevealed && (
        <button
          type="button"
          className="btn"
          onClick={() =>
            onSave(
              updateNight(bundle, night.id, (n) => ({
                ...n,
                finaleRevealed: false,
              })),
            )
          }
        >
          Loka finale aftur
        </button>
      )}
    </section>
  );
}
