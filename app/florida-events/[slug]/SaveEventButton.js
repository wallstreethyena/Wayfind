"use client";
// Preserve the event content key and public props; share the same real save
// control and store with FieldGuideArticle (Measurement v2).
import { GULFPORT_PARADE, GULFPORT_ALIAS } from "../../../lib/gulfportParadeIds.js";
import { MADEIRA_PARADE_RESEARCH, MADEIRA_PARADE_EVENT } from "../../../lib/madeiraParadeIds.js";
import SaveContentButton from "../../components/SaveContentButton";

export default function SaveEventButton({ id, name, image, url }) {
  const legacySaveId = id === `wfc:${GULFPORT_PARADE}` ? `wfc:${GULFPORT_ALIAS}` : id === `wfc:${MADEIRA_PARADE_EVENT}` ? `wfc:${MADEIRA_PARADE_RESEARCH}` : undefined;
  return <SaveContentButton id={id} type="event" legacySaveId={legacySaveId} title={name} image={image} url={url} />;
}
