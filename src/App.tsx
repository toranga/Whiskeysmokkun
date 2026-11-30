import { FormEvent, useMemo, useState } from "react";
import { scoreReview, ROUND_MAX } from "./scoring";
import {
  loadNight,
  saveNight,
  newId,
  type Night,
  type Review,
  type Round,
} from "./store";

type Tab = "smokka" | "stjorna";

export default function App() {
  const [night, setNight] = useState<Night>(() => loadNight());
  const [tab, setTab] = useState<Tab>("smokka");
  const [friendsText, setFriendsText] = useState(night.friends.join("\n"));
  const [roundForm, setRoundForm] = useState({
    title: "",
    trueDistillery: "",
    trueAge: "",
    trueStrength: "",
  });

  function update(next: Night) {
    setNight(next);
    saveNight(next);
  }

  const active = useMemo(
    () => night.rounds.find((r) => r.id === night.activeRoundId) ?? null,
    [night],
  );

  const myReview =
    active && night.you ? active.reviews[night.you] ?? null : null;

  const peersUnlocked = Boolean(myReview);

  function pickYou(name: string) {
    update({ ...night, you: name });
    setTab("smokka");
  }

  function saveFriends(e: FormEvent) {
    e.preventDefault();
    const friends = friendsText
      .split("\n")
      .map((n) => n.trim())
      .filter(Boolean)
      .slice(0, 24);
    update({
      ...night,
      friends,
      you: night.you && friends.includes(night.you) ? night.you : null,
    });
  }

  function createRound(e: FormEvent) {
    e.preventDefault();
    const round: Round = {
      id: newId(),
      title: roundForm.title.trim() || `Helling ${night.rounds.length + 1}`,
      trueDistillery: roundForm.trueDistillery.trim(),
      trueAge: roundForm.trueAge.trim(),
      trueStrength: roundForm.trueStrength.trim(),
      revealed: false,
      reviews: {},
    };
    update({
      ...night,
      rounds: [...night.rounds, round],
      activeRoundId: round.id,
      scoresRevealed: false,
    });
    setRoundForm({
      title: "",
      trueDistillery: "",
      trueAge: "",
      trueStrength: "",
    });
  }

  function submitReview(e: FormEvent) {
    e.preventDefault();
    if (!active || !night.you) return;
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    const review: Review = {
      distillery: String(data.get("distillery") ?? "").trim(),
      age: String(data.get("age") ?? "").trim(),
      strength: String(data.get("strength") ?? "").trim(),
      notes: String(data.get("notes") ?? "").trim(),
    };
    if (!review.distillery || !review.age || !review.strength) return;
    const rounds = night.rounds.map((r) =>
      r.id === active.id
        ? { ...r, reviews: { ...r.reviews, [night.you!]: review } }
        : r,
    );
    update({ ...night, rounds });
  }

  function revealRound(id: string) {
    update({
      ...night,
      rounds: night.rounds.map((r) =>
        r.id === id ? { ...r, revealed: true } : r,
      ),
    });
  }

  function setActive(id: string) {
    update({ ...night, activeRoundId: id });
  }

  function resetNight() {
    if (!confirm("Hreinsa alla smökkun á þessum síma?")) return;
    const blank = {
      friends: night.friends,
      rounds: [] as Round[],
      activeRoundId: null,
      scoresRevealed: false,
      you: night.you,
    };
    update(blank);
  }

  function exportNight() {
    const blob = new Blob([JSON.stringify(night, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "viskimen-nott.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importNight(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Night;
        if (!Array.isArray(parsed.friends) || !Array.isArray(parsed.rounds)) {
          alert("Skráin lítur ekki út eins og Viskímenn-nótt.");
          return;
        }
        update(parsed);
        setFriendsText(parsed.friends.join("\n"));
      } catch {
        alert("Gat ekki lesið skrána.");
      }
    };
    reader.readAsText(file);
  }

  const board = useMemo(() => {
    if (!night.scoresRevealed) return null;
    return night.friends
      .map((name) => {
        let total = 0;
        for (const round of night.rounds) {
          if (!round.revealed) continue;
          const review = round.reviews[name];
          if (!review) continue;
          total += scoreReview(review, {
            distillery: round.trueDistillery,
            age: round.trueAge,
            strength: round.trueStrength,
          }).total;
        }
        return { name, total };
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "is"));
  }, [night]);

  return (
    <div className="shell">
      <p className="eyebrow">Jólasmökkun vina</p>
      <h1 className="hero-brand">Viskímenn</h1>
      <p className="lede">
        Einföld smökkun fyrir 16 vini — engin innskráning, bara þessi sími.
      </p>

      <div className="tabs">
        <button
          type="button"
          className={`btn ${tab === "smokka" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setTab("smokka")}
        >
          Smakka
        </button>
        <button
          type="button"
          className={`btn ${tab === "stjorna" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setTab("stjorna")}
        >
          Stjórna
        </button>
      </div>

      {tab === "smokka" ? (
        <>
          <section className="panel">
            <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
              Hver ert þú?
            </h2>
            <p className="muted">Veldu nafnið þitt á þessum síma.</p>
            <div className="friend-grid">
              {night.friends.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={`friend-chip${night.you === name ? " active" : ""}`}
                  onClick={() => pickYou(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </section>

          {!night.you ? null : !active ? (
            <section className="panel">
              <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
                Bíður eftir hellingu
              </h2>
              <p className="muted">
                Einhver opnar umferð undir <strong>Stjórna</strong>.
              </p>
            </section>
          ) : (
            <section className="panel">
              <p className="eyebrow">{active.revealed ? "Afhjúpað" : "Virk umferð"}</p>
              <h2 className="font-display" style={{ margin: "0.35rem 0 0", fontSize: "1.85rem" }}>
                {active.title}
              </h2>
              {active.revealed ? (
                <div className="reveal-box">
                  <div className="muted">Raunveruleg flaska</div>
                  <div className="font-display" style={{ fontSize: "1.4rem", marginTop: 4 }}>
                    {active.trueDistillery} · {active.trueAge} · {active.trueStrength}
                  </div>
                </div>
              ) : (
                <p className="muted">
                  Blind helling — giskaðu á destillerí, aldur og styrk.
                </p>
              )}

              {!active.revealed ? (
                <form onSubmit={submitReview}>
                  <label>
                    Destillerí
                    <input
                      className="field"
                      name="distillery"
                      required
                      defaultValue={myReview?.distillery ?? ""}
                      key={`${active.id}-d-${myReview?.distillery ?? ""}`}
                    />
                  </label>
                  <label>
                    Aldur
                    <input
                      className="field"
                      name="age"
                      required
                      defaultValue={myReview?.age ?? ""}
                      key={`${active.id}-a-${myReview?.age ?? ""}`}
                    />
                  </label>
                  <label>
                    Styrkur
                    <input
                      className="field"
                      name="strength"
                      required
                      defaultValue={myReview?.strength ?? ""}
                      key={`${active.id}-s-${myReview?.strength ?? ""}`}
                    />
                  </label>
                  <label>
                    Bragðnótur
                    <textarea
                      className="field"
                      name="notes"
                      rows={3}
                      defaultValue={myReview?.notes ?? ""}
                      key={`${active.id}-n-${myReview?.notes ?? ""}`}
                    />
                  </label>
                  <div className="sticky-actions">
                    <button className="btn btn-primary btn-block" type="submit">
                      {myReview ? "Uppfæra smökkun" : "Senda smökkun"}
                    </button>
                  </div>
                </form>
              ) : myReview ? (
                <div style={{ marginTop: "0.85rem" }}>
                  <div className="muted">Þín getgáta</div>
                  <div>
                    {myReview.distillery} · {myReview.age} · {myReview.strength}
                  </div>
                  {myReview.notes ? <p className="muted">{myReview.notes}</p> : null}
                  {(() => {
                    const pts = scoreReview(myReview, {
                      distillery: active.trueDistillery,
                      age: active.trueAge,
                      strength: active.trueStrength,
                    });
                    return night.scoresRevealed ? (
                      <p className="font-display" style={{ fontSize: "1.3rem" }}>
                        {pts.total}/{ROUND_MAX} stig
                      </p>
                    ) : null;
                  })()}
                </div>
              ) : null}

              <div style={{ marginTop: "1.25rem" }}>
                <h3 className="font-display" style={{ margin: 0, fontSize: "1.35rem" }}>
                  Salurinn
                </h3>
                {!peersUnlocked ? (
                  <p className="muted">
                    Sendu þína smökkun til að sjá hvað aðrir á{" "}
                    <strong>þessum síma</strong> skrifuðu.
                  </p>
                ) : (
                  Object.entries(active.reviews).map(([name, review]) => (
                    <div className="peer" key={name}>
                      <div className="font-display" style={{ fontSize: "1.15rem" }}>
                        {name}
                        {name === night.you ? (
                          <span className="muted"> · þú</span>
                        ) : null}
                      </div>
                      <div>
                        {review.distillery} · {review.age} · {review.strength}
                      </div>
                      {review.notes ? (
                        <div className="muted">{review.notes}</div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {board ? (
            <section className="panel">
              <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
                Stigatafla
              </h2>
              {board.map((row, i) => (
                <div className="board-row" key={row.name}>
                  <span>
                    {i + 1}. {row.name}
                  </span>
                  <span className="font-display" style={{ fontSize: "1.25rem" }}>
                    {row.total}
                  </span>
                </div>
              ))}
            </section>
          ) : (
            <p className="muted" style={{ marginTop: "1rem" }}>
              Stigatafla birtist þegar einhver afhjúpar stig undir Stjórna.
            </p>
          )}
        </>
      ) : (
        <>
          <section className="panel">
            <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
              Vinahópurinn
            </h2>
            <p className="muted">Eitt nafn í línu (allt að 24).</p>
            <form onSubmit={saveFriends}>
              <textarea
                className="field"
                rows={8}
                value={friendsText}
                onChange={(e) => setFriendsText(e.target.value)}
              />
              <div className="row">
                <button className="btn btn-primary" type="submit">
                  Vista nöfn
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
              Ný helling
            </h2>
            <form onSubmit={createRound}>
              <label>
                Titill
                <input
                  className="field"
                  value={roundForm.title}
                  onChange={(e) =>
                    setRoundForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Helling 1"
                />
              </label>
              <label>
                Raunverulegt destillerí
                <input
                  className="field"
                  required
                  value={roundForm.trueDistillery}
                  onChange={(e) =>
                    setRoundForm((f) => ({
                      ...f,
                      trueDistillery: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Raunverulegur aldur
                <input
                  className="field"
                  required
                  value={roundForm.trueAge}
                  onChange={(e) =>
                    setRoundForm((f) => ({ ...f, trueAge: e.target.value }))
                  }
                />
              </label>
              <label>
                Raunverulegur styrkur
                <input
                  className="field"
                  required
                  value={roundForm.trueStrength}
                  onChange={(e) =>
                    setRoundForm((f) => ({
                      ...f,
                      trueStrength: e.target.value,
                    }))
                  }
                />
              </label>
              <div className="row">
                <button className="btn btn-primary" type="submit">
                  Stofna og virkja
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
              Umferðir
            </h2>
            {night.rounds.length === 0 ? (
              <p className="muted">Engar umferðir enn.</p>
            ) : (
              night.rounds.map((r) => (
                <div className="peer" key={r.id}>
                  <div className="font-display" style={{ fontSize: "1.2rem" }}>
                    {r.title}
                    {r.id === night.activeRoundId ? (
                      <span className="muted"> · virk</span>
                    ) : null}
                    {r.revealed ? <span className="muted"> · afhjúpað</span> : null}
                  </div>
                  <div className="muted">
                    {r.trueDistillery} · {r.trueAge} · {r.trueStrength}
                  </div>
                  <div className="muted">
                    {Object.keys(r.reviews).length} smakkanir á þessum síma
                  </div>
                  <div className="row">
                    {r.id !== night.activeRoundId ? (
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setActive(r.id)}
                      >
                        Virkja
                      </button>
                    ) : null}
                    {!r.revealed ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => revealRound(r.id)}
                      >
                        Afhjúpa flösku
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="panel">
            <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
              Stig næturinnar
            </h2>
            <p className="muted">
              Reiknast lokal á símanum eftir afhjúpun flösku (10 stig/umferð).
            </p>
            <div className="row">
              {!night.scoresRevealed ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => update({ ...night, scoresRevealed: true })}
                >
                  Sýna stigatöflu
                </button>
              ) : (
                <span className="muted">Stigatafla er sýnileg</span>
              )}
              <button type="button" className="btn btn-ghost" onClick={resetNight}>
                Hreinsa umferðir
              </button>
            </div>
          </section>

          <section className="panel">
            <h2 className="font-display" style={{ margin: 0, fontSize: "1.5rem" }}>
              Deila milli síma
            </h2>
            <p className="muted">
              Gögnin eru á símanum. Flyttu út JSON og sendu (AirDrop / skilaboð), svo
              flytji hinn inn — án netþjóns.
            </p>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={exportNight}>
                Flytja út
              </button>
              <label className="btn btn-ghost" style={{ marginTop: 0 }}>
                Flytja inn
                <input
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) importNight(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </section>
        </>
      )}
    </div>
  );
}