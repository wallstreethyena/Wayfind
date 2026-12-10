import { DisplayFontScope } from "../fontsDisplay";

// The Grand Openings pages use the Fraunces display face (--wf-display) for headings.
export default function GrandOpeningsLayout({ children }) {
  return <DisplayFontScope>{children}</DisplayFontScope>;
}
