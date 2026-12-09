"use client";
// The Bell Estates resident portal. One client island, five states:
//   signed out -> sign in (Google or Apple)
//   signed in, no unit -> claim your unit with the code from the board
//   unit claimed, form missing or not confirmed this year -> the required form
//   member -> the portal (dues, my info, insurance, wall, requests)
//   board -> the portal plus the Board tab
// All reads and writes go straight to Supabase as the signed-in person; the
// rules live in the database (be_ tables, row level security), not here.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  BE_PATH, BE_PHOTO_MAX_BYTES, bePhotoName, beErrorText, bePayHref, beValidateProfile, beInsuranceBody,
} from "../../lib/bellEstates.js";

const LOGO = "/bell-estates/logo.png";

function Logo() {
  return <img className="be-logo" src={LOGO} width={1600} height={600} alt="Bell Estates Condominium Homeowners Association, established 1986" />;
}

function Field({ label, children }) {
  return <label style={{ display: "block" }}><span className="be-label">{label}</span>{children}</label>;
}

function useFlash() {
  const [flash, setFlash] = useState(null);
  const say = useCallback((kind, text) => setFlash(text ? { kind, text } : null), []);
  const node = flash ? <div className={flash.kind === "ok" ? "be-ok" : "be-err"} role={flash.kind === "ok" ? "status" : "alert"}>{flash.text}</div> : null;
  return [node, say];
}

// ── signed out ───────────────────────────────────────────────────────────────
function SignIn() {
  const [flash, say] = useFlash();
  const [busy, setBusy] = useState("");
  async function go(provider) {
    say();
    setBusy(provider);
    try {
      const redirectTo = window.location.origin + BE_PATH;
      const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
      if (error) throw error;
    } catch (e) {
      say("err", "Sign in could not start. Please try again.");
      setBusy("");
    }
  }
  return (
    <div className="be-card" style={{ maxWidth: 480, margin: "0 auto" }}>
      <h2>Resident sign in</h2>
      <p>For Bell Estates owners. Sign in to manage your unit, pay dues and stay in touch with your neighbors.</p>
      {flash}
      <div className="be-stack">
        <button type="button" className="be-btn block" disabled={!!busy} onClick={() => go("google")}>{busy === "google" ? "Opening Google…" : "Continue with Google"}</button>
        <button type="button" className="be-btn ghost block" disabled={!!busy} onClick={() => go("apple")}>{busy === "apple" ? "Opening Apple…" : "Continue with Apple"}</button>
      </div>
    </div>
  );
}

// ── claim a unit ─────────────────────────────────────────────────────────────
function ClaimUnit({ onDone }) {
  const [units, setUnits] = useState(null);
  const [unit, setUnit] = useState("");
  const [code, setCode] = useState("");
  const [board, setBoard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  useEffect(() => {
    let dead = false;
    supabase.rpc("be_open_units").then(({ data, error }) => {
      if (dead) return;
      if (error) { say("err", beErrorText(error)); setUnits([]); return; }
      setUnits((data || []).map((r) => (typeof r === "string" ? r : r.be_open_units)).filter(Boolean));
    });
    return () => { dead = true; };
  }, [say]);
  async function submit(e) {
    e.preventDefault();
    say();
    const target = board ? "55" : unit;
    if (!target) { say("err", "Choose your unit."); return; }
    if (!code.trim()) { say("err", "Enter the code the board gave you."); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("be_claim_unit", { p_unit: target, p_code: code });
    setBusy(false);
    if (error) { say("err", beErrorText(error)); return; }
    if (data === "be_wrong_code") { say("err", "That code does not match this unit. Check it and try again. After five wrong tries you must wait an hour."); return; }
    onDone();
  }
  return (
    <form className="be-card" style={{ maxWidth: 520, margin: "0 auto" }} onSubmit={submit}>
      <h2>{board ? "Board access" : "Claim your unit"}</h2>
      <p>{board ? "Enter the board code." : "Pick your unit and enter the private code the board sent you. Each unit can be claimed once."}</p>
      {flash}
      <div className="be-stack">
        {!board && (
          <Field label="Your unit">
            <select className="be-in" value={unit} onChange={(e) => setUnit(e.target.value)} disabled={!units}>
              <option value="">{units ? (units.length ? "Select a unit" : "Every unit is claimed") : "Loading units…"}</option>
              {(units || []).map((u) => <option key={u} value={u}>Unit {u}</option>)}
            </select>
          </Field>
        )}
        <Field label={board ? "Board code" : "Unit code"}>
          <input className="be-in be-code" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={14} />
        </Field>
        <button className="be-btn block" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
        <button type="button" className="be-linkbtn" onClick={() => { setBoard(!board); say(); }}>{board ? "I am an owner claiming a unit" : "I am on the board"}</button>
      </div>
    </form>
  );
}

// ── the required resident form ───────────────────────────────────────────────
const blankCar = () => ({ make_model: "", color: "", plate: "" });

function ProfileForm({ unit, year, initial, onSaved, firstTime }) {
  const [fullName, setFullName] = useState(initial?.full_name || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [cars, setCars] = useState(initial?.vehicles?.length ? initial.vehicles.map((c) => ({ make_model: c.make_model, color: c.color, plate: c.plate })) : [blankCar()]);
  const [noCar, setNoCar] = useState(!!initial && !initial.vehicles?.length);
  const [hasPets, setHasPets] = useState(!!initial?.has_pets);
  const [pets, setPets] = useState(initial?.pets?.length ? initial.pets.map((p) => p.kind) : [""]);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const setCar = (i, k, v) => setCars((list) => list.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  async function submit(e) {
    e.preventDefault();
    say();
    const draft = { full_name: fullName, phone, email, has_pets: hasPets, vehicles: noCar ? [] : cars, pets: hasPets ? pets.map((kind) => ({ kind })) : [], no_car: noCar };
    const problem = beValidateProfile(draft);
    if (problem) { say("err", problem); return; }
    setBusy(true);
    const { error } = await supabase.rpc("be_save_profile", {
      p_full_name: fullName, p_phone: phone, p_email: email, p_has_pets: hasPets,
      p_vehicles: draft.vehicles, p_pets: draft.pets,
    });
    setBusy(false);
    if (error) { say("err", beErrorText(error)); return; }
    say("ok", "Saved. Thank you.");
    onSaved();
  }
  return (
    <form className="be-card" onSubmit={submit}>
      <h2>{firstTime ? "Welcome to Unit " + unit : "My information"}</h2>
      <p>{firstTime ? "Before you continue, the association needs your current information. This is required once every year (" + year + ")." : "Keep this current. The board uses it for parking, emergencies and notices."}</p>
      {flash}
      <div className="be-stack">
        <Field label="Full name"><input className="be-in" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" maxLength={120} required /></Field>
        <div className="be-row two">
          <Field label="Cell phone"><input className="be-in" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={25} required /></Field>
          <Field label="Email"><input className="be-in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} required /></Field>
        </div>
        <h3>Vehicles</h3>
        <label className="be-check"><input type="checkbox" checked={noCar} onChange={(e) => setNoCar(e.target.checked)} />I do not keep a vehicle at Bell Estates</label>
        {!noCar && cars.map((c, i) => (
          <div className="be-item" key={i}>
            <div className="be-row three">
              <Field label="Make and model"><input className="be-in" value={c.make_model} onChange={(e) => setCar(i, "make_model", e.target.value)} placeholder="Honda Accord" maxLength={80} /></Field>
              <Field label="Color"><input className="be-in" value={c.color} onChange={(e) => setCar(i, "color", e.target.value)} maxLength={40} /></Field>
              <Field label="License plate"><input className="be-in" value={c.plate} onChange={(e) => setCar(i, "plate", e.target.value)} autoCapitalize="characters" maxLength={12} /></Field>
            </div>
            {cars.length > 1 && <button type="button" className="be-linkbtn" onClick={() => setCars((l) => l.filter((_, j) => j !== i))}>Remove this vehicle</button>}
          </div>
        ))}
        {!noCar && cars.length < 6 && <button type="button" className="be-btn ghost small" onClick={() => setCars((l) => [...l, blankCar()])}>Add another vehicle</button>}
        <h3>Pets</h3>
        <label className="be-check"><input type="checkbox" checked={hasPets} onChange={(e) => setHasPets(e.target.checked)} />I have a pet</label>
        {hasPets && pets.map((p, i) => (
          <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}><Field label="Type of pet"><input className="be-in" value={p} onChange={(e) => setPets((l) => l.map((x, j) => (j === i ? e.target.value : x)))} placeholder="Dog, cat, bird" maxLength={60} /></Field></div>
            {pets.length > 1 && <button type="button" className="be-btn ghost small" onClick={() => setPets((l) => l.filter((_, j) => j !== i))}>Remove</button>}
          </div>
        ))}
        {hasPets && pets.length < 8 && <button type="button" className="be-btn ghost small" onClick={() => setPets((l) => [...l, ""])}>Add another pet</button>}
        <button className="be-btn block" disabled={busy} style={{ marginTop: 8 }}>{busy ? "Saving…" : firstTime ? "Save and continue" : "Save my information"}</button>
      </div>
    </form>
  );
}

// ── dues ─────────────────────────────────────────────────────────────────────
function Dues({ settings, unit }) {
  const href = bePayHref(settings.pay_url, unit);
  return (
    <div className="be-card">
      <h2>Pay dues</h2>
      {settings.dues_note ? <div className="be-note">{settings.dues_note}</div> : null}
      {href ? (
        <>
          <p>Payments are handled by Stripe and go directly to the association's bank account. Your card or bank details are never stored on this site.</p>
          <a className="be-btn" href={href} target="_blank" rel="noopener noreferrer">Pay dues securely</a>
        </>
      ) : <p>Online payment is being set up. The board will post here as soon as it is ready.</p>}
    </div>
  );
}

// ── proof of insurance ───────────────────────────────────────────────────────
function Insurance({ settings, onSent }) {
  const [who, setWho] = useState("");
  const [sendTo, setSendTo] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  async function submit(e) {
    e.preventDefault();
    say();
    if (!who.trim() || !sendTo.trim()) { say("err", "Tell us who needs it and where to send it."); return; }
    setBusy(true);
    const { error } = await supabase.from("be_requests").insert({ kind: "insurance", body: beInsuranceBody({ who, sendTo, notes }) });
    setBusy(false);
    if (error) { say("err", beErrorText(error)); return; }
    setWho(""); setSendTo(""); setNotes("");
    say("ok", "Request sent to the board. You can follow it under Requests.");
    onSent();
  }
  return (
    <form className="be-card" onSubmit={submit}>
      <h2>Proof of insurance</h2>
      <p>Need the association's master insurance certificate for your lender or insurer? Request it here.</p>
      {settings.insurance_note ? <div className="be-note">{settings.insurance_note}</div> : null}
      {flash}
      <div className="be-stack">
        <Field label="Who needs it (lender, insurer or your name)"><input className="be-in" value={who} onChange={(e) => setWho(e.target.value)} maxLength={160} /></Field>
        <Field label="Where to send it (email or fax)"><input className="be-in" value={sendTo} onChange={(e) => setSendTo(e.target.value)} maxLength={200} /></Field>
        <Field label="Anything else (loan number, deadline)"><textarea className="be-in" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1500} /></Field>
        <button className="be-btn" disabled={busy}>{busy ? "Sending…" : "Request proof of insurance"}</button>
      </div>
    </form>
  );
}

// ── requests and feedback ────────────────────────────────────────────────────
const KIND_LABEL = { request: "Request", feedback: "Feedback", insurance: "Proof of insurance" };
const STATUS_LABEL = { open: "Received", in_progress: "In progress", done: "Done" };

function Requests({ userId, version }) {
  const [kind, setKind] = useState("request");
  const [body, setBody] = useState("");
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("be_requests").select("id,kind,body,status,board_note,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
    if (error) { say("err", beErrorText(error)); setRows([]); return; }
    setRows(data || []);
  }, [userId, say]);
  useEffect(() => { load(); }, [load, version]);
  async function submit(e) {
    e.preventDefault();
    say();
    if (!body.trim()) { say("err", "Write your message first."); return; }
    setBusy(true);
    const { error } = await supabase.from("be_requests").insert({ kind, body: body.trim() });
    setBusy(false);
    if (error) { say("err", beErrorText(error)); return; }
    setBody("");
    say("ok", "Sent to the board.");
    load();
  }
  return (
    <>
      <form className="be-card" onSubmit={submit}>
        <h2>Requests and feedback</h2>
        <p>Report a repair, ask the board a question or share an idea. Only you and the board can see it.</p>
        {flash}
        <div className="be-stack">
          <Field label="Type">
            <select className="be-in" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="request">Request (repair, question, approval)</option>
              <option value="feedback">Feedback or idea</option>
            </select>
          </Field>
          <Field label="Message"><textarea className="be-in" value={body} onChange={(e) => setBody(e.target.value)} maxLength={3000} /></Field>
          <button className="be-btn" disabled={busy}>{busy ? "Sending…" : "Send to the board"}</button>
        </div>
      </form>
      <div className="be-card">
        <h2>My requests</h2>
        {!rows ? <p>Loading…</p> : !rows.length ? <p>Nothing sent yet.</p> : (
          <div className="be-stack">
            {rows.map((r) => (
              <div className="be-item" key={r.id}>
                <span className="be-pill">{KIND_LABEL[r.kind] || r.kind}</span> <span className="be-meta">{new Date(r.created_at).toLocaleDateString()} · {STATUS_LABEL[r.status] || r.status}</span>
                <div className="be-post-body">{r.body}</div>
                {r.board_note ? <div className="be-note">Board: {r.board_note}</div> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// ── the wall ─────────────────────────────────────────────────────────────────
function Wall({ userId, isAdmin }) {
  const [posts, setPosts] = useState(null);
  const [photoUrls, setPhotoUrls] = useState({});
  const [body, setBody] = useState("");
  const [anon, setAnon] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const fileRef = useRef(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("be_posts")
      .select("id,author_id,author_name,body,photo_path,created_at,be_comments(id,author_id,author_name,body,created_at)")
      .order("created_at", { ascending: false }).limit(50);
    if (error) { say("err", beErrorText(error)); setPosts([]); return; }
    const list = (data || []).map((p) => ({ ...p, be_comments: (p.be_comments || []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at)) }));
    setPosts(list);
    const paths = list.map((p) => p.photo_path).filter(Boolean);
    if (paths.length) {
      const signed = await supabase.storage.from("be-wall").createSignedUrls(paths, 3600);
      const map = {};
      for (const s of signed.data || []) if (s && s.signedUrl && s.path) map[s.path] = s.signedUrl;
      setPhotoUrls(map);
    }
  }, [say]);
  useEffect(() => { load(); }, [load]);
  async function submit(e) {
    e.preventDefault();
    say();
    if (!body.trim()) { say("err", "Write something first."); return; }
    setBusy(true);
    let photoPath = null;
    if (file) {
      photoPath = bePhotoName(file);
      if (!photoPath) { setBusy(false); say("err", "Photos must be JPG, PNG or WebP and under 5 MB."); return; }
      const up = await supabase.storage.from("be-wall").upload(photoPath, file, { contentType: file.type, upsert: false });
      if (up.error) { setBusy(false); say("err", "The photo could not be uploaded. Try a smaller one."); return; }
    }
    const { error } = await supabase.from("be_posts").insert({ body: body.trim(), photo_path: photoPath, author_id: anon ? null : userId });
    setBusy(false);
    if (error) { say("err", beErrorText(error)); return; }
    setBody(""); setFile(null); if (fileRef.current) fileRef.current.value = "";
    load();
  }
  async function remove(table, id) {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) { say("err", beErrorText(error)); return; }
    load();
  }
  return (
    <>
      <form className="be-card" onSubmit={submit}>
        <h2>Community wall</h2>
        <p>Share news, photos and questions with your neighbors. Only Bell Estates residents can see this wall.</p>
        {flash}
        <div className="be-stack">
          <Field label="Your post"><textarea className="be-in" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} /></Field>
          <Field label="Add a photo (optional)">
            <input ref={fileRef} className="be-in" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f && f.size > BE_PHOTO_MAX_BYTES) { say("err", "That photo is over 5 MB. Choose a smaller one."); e.target.value = ""; setFile(null); } else setFile(f || null); }} />
          </Field>
          <label className="be-check"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />Post anonymously (no name is saved with the post)</label>
          <button className="be-btn" disabled={busy}>{busy ? "Posting…" : "Post to the wall"}</button>
        </div>
      </form>
      {!posts ? <div className="be-card"><p>Loading the wall…</p></div> : !posts.length ? <div className="be-card"><p>No posts yet. Be the first to say hello.</p></div> : posts.map((p) => (
        <div className="be-card" key={p.id}>
          <div className="be-meta"><strong style={{ color: "var(--be-text)" }}>{p.author_name || "A neighbor"}</strong> · {new Date(p.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</div>
          <div className="be-post-body">{p.body}</div>
          {p.photo_path && photoUrls[p.photo_path] ? <img className="be-photo" src={photoUrls[p.photo_path]} alt="Photo shared by a resident" loading="lazy" /> : null}
          {(isAdmin || (p.author_id && p.author_id === userId)) && <button type="button" className="be-linkbtn" onClick={() => remove("be_posts", p.id)}>Remove post</button>}
          {p.be_comments.map((c) => (
            <div className="be-comment" key={c.id}>
              <div className="be-meta"><strong style={{ color: "var(--be-text)" }}>{c.author_name || "A neighbor"}</strong> · {new Date(c.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</div>
              <div className="be-post-body">{c.body}</div>
              {(isAdmin || (c.author_id && c.author_id === userId)) && <button type="button" className="be-linkbtn" onClick={() => remove("be_comments", c.id)}>Remove comment</button>}
            </div>
          ))}
          <CommentBox postId={p.id} userId={userId} onDone={load} />
        </div>
      ))}
    </>
  );
}

function CommentBox({ postId, userId, onDone }) {
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setErr("");
    const { error } = await supabase.from("be_comments").insert({ post_id: postId, body: text.trim(), author_id: anon ? null : userId });
    setBusy(false);
    if (error) { setErr(beErrorText(error)); return; }
    setText("");
    onDone();
  }
  return (
    <form className="be-comment" onSubmit={submit}>
      {err ? <div className="be-err" role="alert">{err}</div> : null}
      <label style={{ display: "block" }}><span className="be-label">Add a comment</span>
        <input className="be-in" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} /></label>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
        <label className="be-check"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />Anonymous</label>
        <button className="be-btn ghost small" disabled={busy || !text.trim()}>{busy ? "Posting…" : "Comment"}</button>
      </div>
    </form>
  );
}

// ── board ────────────────────────────────────────────────────────────────────
function Board({ settings, onSettings }) {
  const [units, setUnits] = useState(null);
  const [people, setPeople] = useState({});
  const [requests, setRequests] = useState(null);
  const [form, setForm] = useState({ pay_url: settings.pay_url || "", dues_note: settings.dues_note || "", insurance_note: settings.insurance_note || "" });
  const [flash, say] = useFlash();
  const load = useCallback(async () => {
    const [u, r, v, p, q] = await Promise.all([
      supabase.from("be_units").select("unit,is_board,invite_code,claimed_by,claimed_at").order("unit"),
      supabase.from("be_residents").select("user_id,unit,full_name,phone,email,has_pets,confirmed_year,updated_at"),
      supabase.from("be_vehicles").select("user_id,make_model,color,plate"),
      supabase.from("be_pets").select("user_id,kind"),
      supabase.from("be_requests").select("id,unit,kind,body,status,board_note,created_at").order("created_at", { ascending: false }).limit(100),
    ]);
    const bad = [u, r, v, p, q].find((x) => x.error);
    if (bad) { say("err", beErrorText(bad.error)); }
    const by = {};
    for (const row of r.data || []) by[row.unit] = { ...row, vehicles: [], pets: [] };
    const byUser = {};
    for (const row of Object.values(by)) byUser[row.user_id] = row;
    for (const row of v.data || []) byUser[row.user_id]?.vehicles.push(row);
    for (const row of p.data || []) byUser[row.user_id]?.pets.push(row.kind);
    setUnits(u.data || []); setPeople(by); setRequests(q.data || []);
  }, [say]);
  useEffect(() => { load(); }, [load]);
  async function release(unit) {
    if (!window.confirm("Free Unit " + unit + "? This removes the current resident's information and creates a new code.")) return;
    const { error } = await supabase.rpc("be_release_unit", { p_unit: unit });
    if (error) { say("err", beErrorText(error)); return; }
    say("ok", "Unit " + unit + " is open again with a new code.");
    load();
  }
  async function saveSettings(e) {
    e.preventDefault();
    say();
    const rows = Object.entries(form).map(([key, value]) => ({ key, value: String(value || "").trim() })).filter((r) => r.value);
    if (form.pay_url.trim() && !bePayHref(form.pay_url.trim(), "55")) { say("err", "The payment link must be a Stripe payment link that starts with https://buy.stripe.com/"); return; }
    if (rows.length) {
      const { error } = await supabase.from("be_settings").upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
      if (error) { say("err", beErrorText(error)); return; }
    }
    say("ok", "Settings saved.");
    onSettings();
  }
  async function setRequest(id, patch) {
    const { error } = await supabase.from("be_requests").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { say("err", beErrorText(error)); return; }
    load();
  }
  return (
    <>
      {flash}
      <div className="be-card">
        <h2>Units</h2>
        <p>Give each owner their unit code privately. A claimed unit no longer appears in the list owners choose from.</p>
        {!units ? <p>Loading…</p> : (
          <div className="be-stack">
            {units.filter((u) => !u.is_board).map((u) => {
              const r = people[u.unit];
              return (
                <div className="be-item" key={u.unit}>
                  <strong>Unit {u.unit}</strong> <span className="be-pill">{u.claimed_by ? (r ? "Registered " + r.confirmed_year : "Claimed, form not done") : "Open"}</span>
                  {!u.claimed_by && <div style={{ marginTop: 8 }}>Code: <span className="be-code">{u.invite_code}</span></div>}
                  {r && (
                    <div style={{ marginTop: 8 }}>
                      <div>{r.full_name}</div>
                      <div className="be-meta">{r.phone} · {r.email}</div>
                      <div className="be-meta">Vehicles: {r.vehicles.length ? r.vehicles.map((c) => c.color + " " + c.make_model + " (" + c.plate + ")").join("; ") : "none"}</div>
                      <div className="be-meta">Pets: {r.has_pets ? r.pets.join(", ") : "none"}</div>
                    </div>
                  )}
                  {u.claimed_by && <button type="button" className="be-btn danger small" style={{ marginTop: 10 }} onClick={() => release(u.unit)}>Free this unit</button>}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="be-card">
        <h2>Requests inbox</h2>
        {!requests ? <p>Loading…</p> : !requests.length ? <p>No requests yet.</p> : (
          <div className="be-stack">
            {requests.map((r) => <BoardRequest key={r.id} row={r} onSave={setRequest} />)}
          </div>
        )}
      </div>
      <form className="be-card" onSubmit={saveSettings}>
        <h2>Portal settings</h2>
        <div className="be-stack">
          <Field label="Stripe payment link (starts with https://buy.stripe.com/)"><input className="be-in" value={form.pay_url} onChange={(e) => setForm({ ...form, pay_url: e.target.value })} inputMode="url" maxLength={200} /></Field>
          <Field label="Dues note shown to residents (amount, due date)"><textarea className="be-in" value={form.dues_note} onChange={(e) => setForm({ ...form, dues_note: e.target.value })} maxLength={2000} /></Field>
          <Field label="Insurance note shown to residents"><textarea className="be-in" value={form.insurance_note} onChange={(e) => setForm({ ...form, insurance_note: e.target.value })} maxLength={2000} /></Field>
          <button className="be-btn">Save settings</button>
        </div>
      </form>
    </>
  );
}

function BoardRequest({ row, onSave }) {
  const [note, setNote] = useState(row.board_note || "");
  return (
    <div className="be-item">
      <span className="be-pill">{KIND_LABEL[row.kind] || row.kind}</span> <span className="be-meta">{row.unit ? "Unit " + row.unit : "Board"} · {new Date(row.created_at).toLocaleDateString()}</span>
      <div className="be-post-body">{row.body}</div>
      <div className="be-row two">
        <Field label="Status">
          <select className="be-in" value={row.status} onChange={(e) => onSave(row.id, { status: e.target.value })}>
            <option value="open">Received</option><option value="in_progress">In progress</option><option value="done">Done</option>
          </select>
        </Field>
        <Field label="Note to the resident"><input className="be-in" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note !== (row.board_note || "")) onSave(row.id, { board_note: note || null }); }} maxLength={2000} /></Field>
      </div>
    </div>
  );
}

// ── shell ────────────────────────────────────────────────────────────────────
export default function BellEstatesClient() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [who, setWho] = useState(null);
  const [profile, setProfile] = useState(null);
  const [settings, setSettings] = useState({});
  const [tab, setTab] = useState("wall");
  const [reqVersion, setReqVersion] = useState(0);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!supabase) { setReady(true); return undefined; }
    let dead = false;
    supabase.auth.getSession().then(({ data }) => { if (!dead) { setUser(data?.session?.user || null); setReady(true); } }).catch(() => { if (!dead) setReady(true); });
    const sub = supabase.auth.onAuthStateChange((_e, session) => { if (!dead) setUser(session?.user || null); });
    return () => { dead = true; try { sub?.data?.subscription?.unsubscribe(); } catch {} };
  }, []);

  const userId = user?.id || null;
  const refresh = useCallback(async () => {
    if (!userId) { setWho(null); setProfile(null); return; }
    setLoadError("");
    const { data, error } = await supabase.rpc("be_whoami");
    if (error) { setLoadError(beErrorText(error)); return; }
    setWho(data);
    if (data?.has_profile) {
      const [r, v, p] = await Promise.all([
        supabase.from("be_residents").select("unit,full_name,phone,email,has_pets,confirmed_year").eq("user_id", userId).maybeSingle(),
        supabase.from("be_vehicles").select("make_model,color,plate").eq("user_id", userId),
        supabase.from("be_pets").select("kind").eq("user_id", userId),
      ]);
      setProfile(r.data ? { ...r.data, vehicles: v.data || [], pets: p.data || [] } : null);
    } else setProfile(null);
    if (data?.is_member) {
      const s = await supabase.from("be_settings").select("key,value");
      const map = {};
      for (const row of s.data || []) map[row.key] = row.value;
      setSettings(map);
    }
  }, [userId]);
  useEffect(() => { refresh(); }, [refresh]);

  const tabs = useMemo(() => {
    const list = [["wall", "Community wall"], ["dues", "Pay dues"], ["insurance", "Insurance"], ["requests", "Requests"]];
    if (who?.unit) list.splice(2, 0, ["info", "My information"]);
    if (who?.is_admin) list.push(["board", "Board"]);
    return list;
  }, [who]);

  let body;
  if (!ready) body = <p className="be-sub">Loading…</p>;
  else if (!supabase) body = <div className="be-err" role="alert">The resident portal is not available right now. Please try again later.</div>;
  else if (!user) body = <SignIn />;
  else if (loadError) body = <div className="be-err" role="alert">{loadError}</div>;
  else if (!who) body = <p className="be-sub">Loading your account…</p>;
  else if (!who.is_admin && !who.unit) body = <ClaimUnit onDone={refresh} />;
  else if (!who.is_admin && !who.is_member) body = <ProfileForm unit={who.unit} year={who.year} initial={profile} firstTime onSaved={refresh} />;
  else {
    body = (
      <>
        <div className="be-tabs" role="tablist" aria-label="Resident portal">
          {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="be-tab" onClick={() => setTab(id)}>{label}</button>)}
        </div>
        {tab === "wall" && <Wall userId={user.id} isAdmin={!!who.is_admin} />}
        {tab === "dues" && <Dues settings={settings} unit={who.unit || "55"} />}
        {tab === "info" && who.unit && <ProfileForm unit={who.unit} year={who.year} initial={profile} onSaved={refresh} />}
        {tab === "insurance" && <Insurance settings={settings} onSent={() => setReqVersion((n) => n + 1)} />}
        {tab === "requests" && <Requests userId={user.id} version={reqVersion} />}
        {tab === "board" && who.is_admin && <Board settings={settings} onSettings={refresh} />}
      </>
    );
  }

  const signedInLine = user && who ? (who.is_admin ? "Board" : who.unit ? "Unit " + who.unit + (profile?.full_name ? " · " + profile.full_name : "") : "") : "";
  return (
    <div className="be-wrap">
      <Logo />
      {!user || !who || (!who.is_member) ? (
        <>
          <p className="be-kicker">Brockton, Massachusetts</p>
          <h1 className="be-h1 be-serif">Welcome home</h1>
          <p className="be-sub">The private resident portal for the owners of Bell Estates.</p>
        </>
      ) : (
        <p className="be-kicker">{signedInLine || "Resident portal"}</p>
      )}
      <hr className="be-rule" />
      {body}
      <p className="be-foot">
        Bell Estates Condominium Association · Established 1986
        {user ? <><br /><button type="button" className="be-linkbtn" onClick={() => supabase.auth.signOut()}>Sign out</button></> : null}
      </p>
    </div>
  );
}
