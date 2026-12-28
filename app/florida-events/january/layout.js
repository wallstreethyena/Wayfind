import { DisplayFontScope } from "../../fontsDisplay";

// The January roundup sets headings in the display font (the shared seasonal
// card styles), so it loads Fraunces like the seasonal pages do.
export default function JanuaryEventsLayout({ children }) {
  return <DisplayFontScope>{children}</DisplayFontScope>;
}
