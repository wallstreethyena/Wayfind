import { DisplayFontScope } from "../fontsDisplay";
import { VALENTINES_THEME_CSS } from "../../lib/valentinesTheme.js";
import { styleHtml } from "../../lib/styleHtml.js";

// data-wf-own-theme keeps the sitewide Christmas backdrop off these pages.
export default function SeasonalLayout({ children }) {
  return (
    <DisplayFontScope>
      <style dangerouslySetInnerHTML={styleHtml(VALENTINES_THEME_CSS)} />
      <div className="wf-vday" data-wf-own-theme="valentines">{children}</div>
    </DisplayFontScope>
  );
}
