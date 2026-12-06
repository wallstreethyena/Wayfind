import { DisplayFontScope } from "../fontsDisplay";

// The compare pages use the Fraunces display face (--wf-display) for headings.
export default function CompareLayout({ children }) {
  return <DisplayFontScope>{children}</DisplayFontScope>;
}
