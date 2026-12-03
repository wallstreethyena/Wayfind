"use client";
// Preserve the event content key and public props; share the same real save
// control and store with FieldGuideArticle (Measurement v2).
import SaveContentButton from "../../components/SaveContentButton";

export default function SaveEventButton({ id, name, image, url }) {
  return <SaveContentButton id={id} type="event" title={name} image={image} url={url} />;
}
