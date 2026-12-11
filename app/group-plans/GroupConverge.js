"use client";
import { formatGroupTimeShort } from "../../lib/groupPlanTime.js";
import { SMS_SUBSCRIBE_CONSENT_TEXT } from "../../lib/groupPlanShareText.js";
import { GROUP_CONVERGE_COPY, groupBookOffer, legacyPlaceId, orderedReactions } from "../../lib/groupConverge.js";
import { track } from "../../lib/track.js";
import { C } from "../components/kit.js";
import { PlaceCard, staleFactsNote } from "./GroupPlaceOptions.js";
import { GroupVoteIntro } from "./GroupFrame.js";
import { styleHtml } from "../../lib/styleHtml.js";

// Mobile first. At 390px the three reactions stack full width.
// Wider screens may sit them in a row. Motion stays under half a second.
export const GROUP_CONVERGE_CSS = `
.gc{box-sizing:border-box;max-width:520px;margin:0 auto;padding:0 16px}
.gc *{box-sizing:border-box}
.gc-banner{margin:0 0 16px;padding:14px;border:1px solid ${C.border};border-radius:16px;background:${C.panel}}
.gc-kicker{margin:0 0 4px;font-size:13px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:${C.accent}}
.gc-pick{margin:0 0 12px;font-size:22px;line-height:1.25;color:${C.text}}
.gc-status{margin:0;font-size:16px;line-height:1.45;font-weight:700;color:${C.text}}
.gc-book,.gc-send,.gc-react button{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;padding:12px 16px;border-radius:999px;font:inherit;font-size:16px;font-weight:800;text-decoration:none;cursor:pointer;touch-action:manipulation}
.gc-book,.gc-send{background:${C.accent};border:2px solid ${C.accent};color:#040810}
.gc-react{display:flex;flex-direction:column;gap:8px}
.gc-react button{border:2px solid ${C.border};background:${C.card};color:${C.text}}
.gc-react button[aria-pressed="true"]{border-color:${C.accent};background:${C.accent};color:#040810}
.gc-card{display:flex;flex-direction:column;gap:10px;margin:0 0 14px;padding:10px;border:2px solid ${C.border};border-radius:18px;background:${C.card}}
.gc-label{margin:0;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:${C.accent}}
.gc-step{margin:0 0 16px;padding:14px;border:1px solid ${C.border};border-radius:18px;background:${C.panel}}
.gc-step h2{margin:0 0 12px;font-size:18px;line-height:1.3;color:${C.text}}
.gc-chip{position:relative;display:flex;align-items:center;gap:12px;min-height:48px;margin:0 0 8px;padding:12px 14px;border:2px solid ${C.border};border-radius:14px;background:${C.card};font-weight:700}
.gc-chip input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
.gc-chip:has(input:checked){border-color:${C.accent};background:rgba(249,115,22,.14)}
.gc-error{margin:12px 0 0;padding:10px 14px;border-left:3px solid #f87171;background:rgba(248,113,113,.14);font-weight:700;color:#FCA5A5}
.gc-link{min-height:44px;padding:8px 4px;border:0;background:none;color:${C.light};font:inherit;font-size:16px;text-decoration:underline;cursor:pointer}
.gc-note{margin:10px 0 0;font-size:13px;line-height:1.45;color:${C.muted}}
.gc button:focus-visible,.gc a:focus-visible,.gc input:focus-visible{outline:3px solid ${C.accent};outline-offset:3px}
@media(min-width:720px){.gc-react{flex-direction:row}.gc-react button{flex:1 1 0}}
@media(prefers-reduced-motion:reduce){.gc *,.gc *::before,.gc *::after{animation:none!important;transition:none!important}}
`;

function emit(onTrack, event, params) {
  const fn = typeof onTrack === "function" ? onTrack : track;
  try { fn(event, params || {}); } catch (e) {}
}

const firstName = (value) => {
  const raw = String(value || "").trim().split(/\s+/)[0] || "Your host";
  return raw.length > 1 ? raw[0].toUpperCase() + raw.slice(1) : raw.toUpperCase();
};

export function groupConvergeBanner(plan, onTrack) {
  const result = plan && plan.convergence;
  if (!result || (!result.settled && !result.statusText)) return null;
  const place = result.settled ? (plan.places || []).find((item) => item.id === result.placeId) || null : null;
  const offer = place ? groupBookOffer(place) : null;
  const name = (place && place.name) || result.placeName || GROUP_CONVERGE_COPY.sharedSpot;
  return <section className="gc-banner" aria-label="Group pick">
    <style dangerouslySetInnerHTML={styleHtml(GROUP_CONVERGE_CSS)}/>
    {result.settled ? <>
      <p className="gc-kicker">{result.headline || GROUP_CONVERGE_COPY.picked}</p>
      <h2 className="gc-pick">{name}</h2>
      {offer ? <a className="gc-book" href={offer.href} rel="noreferrer sponsored nofollow" data-partner={offer.partner} onClick={() => emit(onTrack, "group_book_cta_click", { partner: offer.partner })}>{GROUP_CONVERGE_COPY.book}</a> : null}
    </> : <p className="gc-status" role="status" aria-live="polite" data-converge-status="waiting">{result.statusText}</p>}
  </section>;
}

export function groupConvergeForm({
  plan, busy, error, guestName, setGuestName, reactions, setReaction,
  available, toggle, smsOn, setSmsOn, voterPhone, setVoterPhone,
  onSend, onDecline, onWithdraw, isGroupJoin, saved, response, onTrack,
}) {
  const deadline = formatGroupTimeShort(plan.deadline, plan.timeZone);
  const original = plan.places.find((place) => place.id === plan.originalPlaceId) || plan.places[0];
  return <div className="gb gc" data-converge="1">
    <style dangerouslySetInnerHTML={styleHtml(GROUP_CONVERGE_CSS)}/>
    <GroupVoteIntro title={`${firstName(plan.organizerName)} started a group vote`}>
      <p className="gp-lede">{plan.invitee?.name ? `An invitation for ${plan.invitee.name}` : "React to each spot. The group lands on one pick."}</p>
    </GroupVoteIntro>
    {groupConvergeBanner(plan, onTrack)}
    {plan.status !== "open" ? <section className="gc-step"><h2>{plan.status === "finalized" ? GROUP_CONVERGE_COPY.picked : GROUP_CONVERGE_COPY.closed}</h2><p className="gc-note">{GROUP_CONVERGE_COPY.returnLink}</p></section> : <>
      <p className="gc-note">Voting ends {deadline}. No account needed.</p>
      {isGroupJoin && <section className="gc-step" aria-label="Your name"><label className="gp-field">{GROUP_CONVERGE_COPY.yourName}<input required maxLength={40} autoComplete="given-name" placeholder="First name" value={guestName} onChange={(e) => setGuestName(e.target.value)}/></label></section>}
      <section className="gc-step" aria-labelledby="gc-spots"><h2 id="gc-spots">How does each spot sound?</h2>
        {plan.places.map((place) => <article className="gc-card" key={place.id} data-place-id={place.id}>
          <p className="gc-label">{place.id === original?.id ? `${firstName(plan.organizerName)}'s pick` : "Another spot"}</p>
          {PlaceCard({ place })}
          {staleFactsNote(place, plan.timeZone)}
          <div className="gc-react" role="group" aria-label={`Reactions for ${place.name}`}>
            {[["loved", GROUP_CONVERGE_COPY.loved], ["meh", GROUP_CONVERGE_COPY.meh], ["not_for_me", GROUP_CONVERGE_COPY.notForMe]].map(([value, label]) => <button type="button" key={value} aria-pressed={reactions[place.id] === value} data-reaction={value} onClick={() => setReaction(place.id, value)}>{label}</button>)}
          </div>
        </article>)}
      </section>
      <section className="gc-step" aria-labelledby="gc-days"><h2 id="gc-days">{GROUP_CONVERGE_COPY.days}</h2>
        {plan.times.map((time) => <label className="gc-chip" key={time.id}><input type="checkbox" checked={available.includes(time.id)} onChange={(e) => toggle(time.id, e.target.checked)}/><span>{formatGroupTimeShort(time, plan.timeZone)}</span></label>)}
      </section>
      <section className="gc-step" aria-labelledby="gc-send"><h2 id="gc-send">Send it</h2>
        <div className="gc-sms ph-no-capture" data-sentry-mask=""><label className="gp-choice"><input type="checkbox" checked={smsOn} onChange={(e) => setSmsOn(e.target.checked)}/><span><strong>Sign up for Wayfind texts</strong><small className="gc-note">{SMS_SUBSCRIBE_CONSENT_TEXT} <a href="/terms" target="_blank" rel="noopener">Terms</a> · <a href="/privacy" target="_blank" rel="noopener">Privacy</a></small></span></label>{smsOn && <label className="gp-field">Your mobile number<input type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 555 5555" value={voterPhone} onChange={(e) => setVoterPhone(e.target.value)}/></label>}</div>
        <button type="button" className="gc-send" disabled={busy} onClick={onSend}>{busy ? "Saving…" : response && !response.declined ? GROUP_CONVERGE_COPY.update : GROUP_CONVERGE_COPY.send}</button>
        {error && <p className="gc-error" role="alert">{error}</p>}
        <div><button type="button" className="gc-link" disabled={busy} onClick={onDecline}>I can’t make it</button>{response && !isGroupJoin && <button type="button" className="gc-link" disabled={busy} onClick={onWithdraw}>Withdraw my reactions</button>}</div>
        {saved && <p className="gc-note" role="status">{response?.declined ? `Got it. You can change this until ${deadline}` : `Reactions sent. You can change them until ${deadline}`}</p>}
        <p className="gc-note">{GROUP_CONVERGE_COPY.returnLink}</p>
      </section>
    </>}
  </div>;
}

export function convergeSendPlaceId(plan, reactions) {
  return legacyPlaceId(plan.places, orderedReactions(plan.places, reactions));
}
