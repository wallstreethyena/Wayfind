import ReturnToWayfind from "../components/ReturnToWayfind";
// Counsel-note placeholders removed. Remaining sentences are only the facts already published on this page. No new legal claims added.
export const metadata = { alternates: { canonical: "https://www.gowayfind.com/privacy" }, title: "Privacy & Disclosures | Wayfind", description: "What Wayfind collects, how it may be shared or sold, and how affiliate links are disclosed — in plain language." };

const S = {
  page: { background: "#0D1117", color: "#E6EDF3", minHeight: "100dvh", padding: "40px 20px 80px", fontFamily: "var(--wf-sans)" },
  wrap: { maxWidth: 720, margin: "0 auto", lineHeight: 1.65, fontSize: 15 },
  h1: { fontSize: 26, fontWeight: 800, marginBottom: 4 },
  date: { color: "#8B949E", fontSize: 13, marginBottom: 28 },
  h2: { fontSize: 17, fontWeight: 800, marginTop: 28, marginBottom: 8, color: "#F0883E" },
  p: { margin: "0 0 12px", color: "#C9D1D9" },
  li: { margin: "0 0 8px", color: "#C9D1D9" },
  a: { color: "#F0883E", textDecoration: "underline", textUnderlineOffset: 2 },
};

export default function Privacy() {
  return (
    <div style={S.page} className="wf-page-canvas">
      <div style={S.wrap}>
        <h1 style={S.h1}>Privacy &amp; Disclosures</h1>
        <div style={S.date}>Wayfind &middot; Operated by WAYFIND LLC &middot; Effective August 1, 2026 &middot; Updated December 23, 2026</div>

        <h2 style={S.h2}>What Wayfind is</h2>
        <p style={S.p}>Wayfind is an AI Local Decision Engine for Florida, founded in Sarasota and Tampa Bay. It picks the right thing to do near you. You can use most of it without an account. WAYFIND LLC is the data controller for the personal information described here.</p>

        <h2 style={S.h2}>What we collect</h2>
        <p style={S.p}>If you create an account: your email address. If you choose Sign in with Apple, Apple may provide the email address you choose to share (including a private relay address) and, on the first authorization, the name you choose to share. Authentication credentials are managed by Supabase and Apple; Wayfind does not receive or store plaintext passwords. Supabase stores salted password hashes for password-based accounts.</p>
        <p style={S.p}>If you sign up for the weekly email: your email address, the area you picked, and when and where you agreed to get it. Every email has a one click unsubscribe.</p>
        <p style={S.p}>If you use features: places you save, like, or write tips about, and coupons you keep. Your search location is used to find nearby places and power results. Preferences for signed-out visitors (saved spots, likes, settings) are stored on your own device and never leave it unless you sign in.</p>
        <p style={S.p}>If you post a tip, review or photo on a place page, it is public, shown with the name you post under. Before it goes up, its text and photos are checked by OpenAI&rsquo;s moderation service. Anyone can report a post; a reported post is hidden while we review it, and you can block a member so you no longer see their posts.</p>

        <p style={S.p}>If you use Wayfind inside an AI assistant such as Claude, ChatGPT or Grok: the assistant sends us only the inputs a lookup needs, such as a city, dates or a keyword. We use them to answer that one request and do not store them. We count which lookup ran and whether it worked, without the question, the city or who asked. We never receive your conversation. The assistant&rsquo;s own provider has its own privacy policy. More on <a style={S.a} href="/connect">the connector page</a>. Support: <a style={S.a} href="/support">gowayfind.com/support</a>.</p>

        <h2 style={S.h2}>How long we keep it</h2>
        <p style={S.li}>&bull; <b>Account data</b> (email, saved places, tips): kept while your account exists; deleted when your account is deleted.</p>
        <p style={S.li}>&bull; <b>On-device data</b> (signed-out saves and preferences): stays on your device until you clear it; we never see it.</p>
        <p style={S.li}>&bull; <b>Analytics events</b>: retained by PostHog and Google Analytics (GA4) per our project and property retention settings.</p>
        <p style={S.li}>&bull; <b>Server logs</b> (Vercel): short-lived operational logs.</p>
        <p style={S.li}>&bull; <b>Text message signups</b> (name, mobile number, consent record): kept while you’re subscribed; the opt-out record is kept after you reply STOP so you aren’t texted again.</p>

        <h2 style={S.h2}>Legal bases</h2>
        <p style={S.p}>Where laws such as the GDPR apply, we process personal data on these bases: performing our service for you (accounts, saved places), our legitimate interest in understanding and improving the product (analytics, security), and your consent where required (marketing email, if ever introduced).</p>

        <h2 style={S.h2}>Your rights</h2>
        <p style={S.p}>You can request access to, a copy of, or deletion of your personal data at any time. To delete your account yourself, open the app, go to Account, then Delete account. This removes your account, saved places, likes, lists, photos, and tips you posted. If Sign in with Apple was used, we also ask Apple to revoke that sign in where possible.</p>
        <p style={S.p}>You can also email <a style={S.a} href="mailto:privacy@gowayfind.com">privacy@gowayfind.com</a> from the address on your account and we will verify the request and respond.</p>
        <p style={S.p}>Signed-out data lives on your device: clearing your browser storage removes it completely.</p>

        <h2 style={S.h2}>Sale or sharing of personal information</h2>
        <p style={S.p}>We do not currently sell or share personal information for cross-context behavioral advertising, as those terms are defined under applicable law (for example, the CCPA/CPRA). We reserve the right to do so in the future. We treat a Global Privacy Control signal from your browser as a request to opt out of the ad measurement described below.</p>

        <h2 style={S.h2}>International transfers</h2>
        <p style={S.p}>Wayfind's providers (Vercel, Supabase, Apple, PostHog, Google, Resend) process data in the United States. If you use Wayfind from outside the US, your data is transferred to and processed in the US.</p>

        <h2 style={S.h2}>Location data &amp; analytics</h2>
        <p style={S.p}>Your precise device location (if you grant it) is used in your browser to rank nearby places and is sent to Google's Places service to run your searches. Analytics events describe features used and screens viewed. This page does not state whether location coordinates are included in analytics events. See &ldquo;Sale or sharing of personal information&rdquo; above for how location data is treated with respect to sale or sharing.</p>

        <h2 style={S.h2}>Analytics, consent &amp; opt-out</h2>
        <p style={S.p}>We use PostHog and Google Analytics (GA4) to understand how the site and app are used (pages and screens viewed, features tapped, and how visitors find Wayfind) so we can improve them. Google Analytics may set first-party cookies in your browser to measure site visits and navigation on the web; it is not loaded inside our native iOS app or on private Group Vote plan pages. Analytics are for product improvement and site measurement. Web performance metrics (page speed measurements) are also collected.</p>

        <h2 style={S.h2}>Ad measurement</h2>
        <p style={S.p}>If you reach Wayfind from a Google ad and later book through one of our partners (for example Viator), we may send Google the ad click identifier that Google added to the link, the time of the booking, and the commission Wayfind earned, so we can measure which ads lead to bookings. We do not send your name, email address, phone number, or street address. We do not send this for visitors in the European Economic Area, the United Kingdom, or Switzerland, or when your browser sends a Global Privacy Control signal. We keep the ad click identifier for about 90 days, then delete it from our records.</p>

        <h2 style={S.h2}>Device recognition</h2>
        <p style={S.p}>To remember your preferences and recognize a returning device, we store a random, anonymous device identifier in your browser &mdash; in local storage and a first-party cookie that can last up to two years. It contains no personal information and is <b>first-party only</b>: we never use it for cross-site or cross-app tracking, and we never use fingerprinting or &ldquo;evercookie&rdquo; techniques to recreate it after you delete it. If you sign in, that device is linked to your account so your saved spots and preferences follow you across sessions and devices. <b>Opt out:</b> turn on &ldquo;Do Not Track&rdquo; in your browser and we switch to a session-only identifier that is not kept between visits; clearing your browser&rsquo;s site data removes it entirely.</p>

        <h2 style={S.h2}>Children</h2>
        <p style={S.p}>Wayfind is not directed at children and we do not knowingly collect personal information from children under 13. If you believe a child has provided us personal information, contact <a style={S.a} href="mailto:privacy@gowayfind.com">privacy@gowayfind.com</a> and we will delete it.</p>

        <h2 style={S.h2}>Security practices</h2>
        <p style={S.p}>All traffic is encrypted in transit (HTTPS). Accounts and data are hosted by Supabase with row-level security policies limiting each user to their own records. Passwords are never stored by Wayfind in any form (see above). Access to production systems is limited to the operator.</p>

        <h2 style={S.h2}>Emails</h2>
        <p style={S.p}>We send account emails (confirmation, password reset) through Resend and Supabase. No marketing email without your consent.</p>

        <h2 style={S.h2}>Group Vote, text messages &amp; contacts</h2>
        <p style={S.p}><b>Picking friends from your contacts.</b> To make voting easier and more convenient, Group Vote can open your phone’s own contact picker or Messages app so you can send your vote invite. If you pick friends from your contacts, we use them only to help you send your vote invite. We don’t upload or store your contact list. Numbers you pick stay on your own device (we may remember your recent picks on that device so resending is one tap), and the invite is sent from your own phone, not by Wayfind.</p>
        <p style={S.p}><b>Text messages from Wayfind.</b> When you vote, you can choose to sign up for future Wayfind texts about Florida plans, events and picks. If you sign up, we keep your first name, mobile number, the exact consent wording you saw, when you agreed, which vote you agreed on, and your IP address and device type as a record of your consent. We use this only to send you those texts. Texts are recurring automated marketing messages, up to 4 a month; message and data rates may apply. Consent isn’t required to vote or to buy anything. Reply STOP to any text to stop them, or HELP for help, or email hello@gowayfind.com. We keep your number and consent record while you’re subscribed and keep the opt-out record after you stop so we don’t text you again. We don’t sell or share mobile numbers or text-message consent with third parties for their own marketing.</p>

        <h2 style={S.h2}>Affiliate disclosure</h2>
        <p style={S.p}>Some links to tickets, tours, hotels, and experiences (for example via Viator, GetYourGuide, Stay22 and its booking partners, and Travelpayouts and its partner brands such as Tiqets, Klook and TicketNetwork) are affiliate links. If you book through them, Wayfind may earn a commission. Commissions never influence our merit-based Wayfind Score. Where a placement is sponsored or commercially promoted, it is clearly labeled as such.</p>

        <h2 id="ai" style={S.h2}>AI features</h2>
        <p style={S.p}>Wayfind&rsquo;s planner, the Santa and Wayfind chat, the trip workspace&rsquo;s &ldquo;Ask Wayfind&rdquo; and the table concierge use AI to write their answers. The first time you send one a message, Wayfind asks for your permission. If you agree, what you type and the trip or place you are asking about are sent to OpenAI and Anthropic, which process it to write the answer. If you choose Not now, nothing is sent. Your answer is remembered on that device; clearing the site&rsquo;s data in your browser or app resets it. Please don&rsquo;t type private details such as card numbers or passwords into a chat.</p>

        <h2 style={S.h2}>Push notifications</h2>
        <p style={S.p}>In the Wayfind iPhone app, notifications are off until you turn them on. If you do, we store your device&rsquo;s push token, linked to your account when you are signed in, and use Apple&rsquo;s push service to send them. The token is removed when you delete your account or when Apple tells us it is no longer valid. You can turn notifications off at any time in your iPhone&rsquo;s Settings.</p>

        <h2 style={S.h2}>Service providers</h2>
        <p style={S.p}>Wayfind runs on Vercel and uses Google Maps Platform for places and maps, Supabase for accounts and data, Apple for optional Sign in with Apple authentication, PostHog and Google Analytics (GA4) for analytics, OpenAI and Anthropic for AI answers and for checking posts, Meta for ad measurement on the website (not inside the iPhone app), Resend for email, and Stay22 and Travelpayouts for booking-link optimization and affiliate tracking. Stay22&rsquo;s booking-link script runs only on the pages where it has a hotel-search link to optimize, not site-wide; Travelpayouts attribution runs through a server-side redirect link rather than a page script. Each may set a cookie on its own domain to attribute a booking and processes only what is needed to provide the service.</p>

        <h2 style={S.h2}>Contact</h2>
        <p style={S.p}>WAYFIND LLC &middot; <a style={S.a} href="mailto:privacy@gowayfind.com">privacy@gowayfind.com</a></p>

        <p style={{ ...S.p, marginTop: 32 }}><ReturnToWayfind style={S.a} /></p>
      </div>
    </div>
  );
}
