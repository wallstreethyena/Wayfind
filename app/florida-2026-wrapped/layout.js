import { DisplayFontScope } from "../fontsDisplay";

// The page heading uses the Fraunces display face (--wf-display).
export default function FloridaWrappedLayout({ children }) {
  return <DisplayFontScope>{children}</DisplayFontScope>;
}
