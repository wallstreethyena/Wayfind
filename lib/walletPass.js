// lib/walletPass.js: SERVER-ONLY. Builds one signed Apple Wallet pass (.pkpass)
// for a saved Wayfind event. No package: a pass is a zip of pass.json, images, a
// SHA-1 manifest and a detached CMS signature, all from node:crypto and zlib.
//
// The pass is a SAVED PLAN, never a ticket: style "generic" (Apple keeps the
// eventTicket style for passes that get a person in), no barcode, and the back
// says so first. Proved against openssl in scripts/test-wallet-pass.mjs.
import { X509Certificate, createHash, createPrivateKey, sign } from "node:crypto";
import { crc32 } from "node:zlib";
import { WALLET_PASS_IMAGES } from "./walletPassAssets.js";
import { clockText, dayLabel } from "./eventReminder.js";
import { calendarTimes } from "./eventCalendar.js";
import { utcCalendarDateKey } from "./siteTime.js";

// Apple's public intermediate (WWDR G4, valid to 2030-12-10), from
// https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer. Not a secret.
export const WWDR_G4_PEM = `-----BEGIN CERTIFICATE-----
MIIEVTCCAz2gAwIBAgIUE9x3lVJx5T3GMujM/+Uh88zFztIwDQYJKoZIhvcNAQEL
BQAwYjELMAkGA1UEBhMCVVMxEzARBgNVBAoTCkFwcGxlIEluYy4xJjAkBgNVBAsT
HUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRYwFAYDVQQDEw1BcHBsZSBS
b290IENBMB4XDTIwMTIxNjE5MzYwNFoXDTMwMTIxMDAwMDAwMFowdTFEMEIGA1UE
Aww7QXBwbGUgV29ybGR3aWRlIERldmVsb3BlciBSZWxhdGlvbnMgQ2VydGlmaWNh
dGlvbiBBdXRob3JpdHkxCzAJBgNVBAsMAkc0MRMwEQYDVQQKDApBcHBsZSBJbmMu
MQswCQYDVQQGEwJVUzCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBANAf
eKp6JzKwRl/nF3bYoJ0OKY6tPTKlxGs3yeRBkWq3eXFdDDQEYHX3rkOPR8SGHgjo
v9Y5Ui8eZ/xx8YJtPH4GUnadLLzVQ+mxtLxAOnhRXVGhJeG+bJGdayFZGEHVD41t
QSo5SiHgkJ9OE0/QjJoyuNdqkh4laqQyziIZhQVg3AJK8lrrd3kCfcCXVGySjnYB
5kaP5eYq+6KwrRitbTOFOCOL6oqW7Z+uZk+jDEAnbZXQYojZQykn/e2kv1MukBVl
PNkuYmQzHWxq3Y4hqqRfFcYw7V/mjDaSlLfcOQIA+2SM1AyB8j/VNJeHdSbCb64D
YyEMe9QbsWLFApy9/a8CAwEAAaOB7zCB7DASBgNVHRMBAf8ECDAGAQH/AgEAMB8G
A1UdIwQYMBaAFCvQaUeUdgn+9GuNLkCm90dNfwheMEQGCCsGAQUFBwEBBDgwNjA0
BggrBgEFBQcwAYYoaHR0cDovL29jc3AuYXBwbGUuY29tL29jc3AwMy1hcHBsZXJv
b3RjYTAuBgNVHR8EJzAlMCOgIaAfhh1odHRwOi8vY3JsLmFwcGxlLmNvbS9yb290
LmNybDAdBgNVHQ4EFgQUW9n6HeeaGgujmXYiUIY+kchbd6gwDgYDVR0PAQH/BAQD
AgEGMBAGCiqGSIb3Y2QGAgEEAgUAMA0GCSqGSIb3DQEBCwUAA4IBAQA/Vj2e5bbD
eeZFIGi9v3OLLBKeAuOugCKMBB7DUshwgKj7zqew1UJEggOCTwb8O0kU+9h0UoWv
p50h5wESA5/NQFjQAde/MoMrU1goPO6cn1R2PWQnxn6NHThNLa6B5rmluJyJlPef
x4elUWY0GzlxOSTjh2fvpbFoe4zuPfeutnvi0v/fYcZqdUmVIkSoBPyUuAsuORFJ
EtHlgepZAE9bPFo22noicwkJac3AfOriJP6YRLj477JxPxpd1F1+M02cHSS+APCQ
A1iZQT0xWmJArzmoUUOSqwSonMJNsUvSq3xKX+udO7xPiEAGE/+QF4oIRynoYpgp
pU8RBWk6z/Kf
-----END CERTIFICATE-----`;

// ── zip (stored, no compression) ────────────────────────────────────────────
export function zipStore(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name, "utf8"), crc = crc32(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x21, 12); // 1980-01-01
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(offset, 42);
    parts.push(h, n, data); central.push(c, n);
    offset += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

// ── CMS (RFC 5652) detached signature ───────────────────────────────────────
function der(tag, ...kids) {
  const body = Buffer.concat(kids), len = body.length;
  if (len < 128) return Buffer.concat([Buffer.from([tag, len]), body]);
  const bytes = [];
  for (let n = len; n > 0; n = Math.floor(n / 256)) bytes.unshift(n & 255);
  return Buffer.concat([Buffer.from([tag, 128 | bytes.length, ...bytes]), body]);
}
const seq = (...k) => der(0x30, ...k);
const setOf = (tag, kids) => der(tag, ...kids.sort(Buffer.compare));
const oid = (hex) => der(0x06, Buffer.from(hex, "hex"));
const OID = { data: "2a864886f70d010701", signed: "2a864886f70d010702", type: "2a864886f70d010903", digest: "2a864886f70d010904", time: "2a864886f70d010905", sha256: "608648016503040201", rsa: "2a864886f70d010101" };
const NULL = Buffer.from([5, 0]);
const INT1 = Buffer.from([2, 1, 1]);

/** The elements directly inside one DER value. */
function children(buf) {
  const read = (at) => {
    let len = buf[at + 1], head = 2;
    if (len & 128) { const n = len & 127; len = 0; for (let i = 0; i < n; i += 1) len = len * 256 + buf[at + 2 + i]; head += n; }
    return { from: at, body: at + head, to: at + head + len };
  };
  const out = [], outer = read(0);
  for (let at = outer.body; at < outer.to;) { const e = read(at); out.push(buf.subarray(e.from, e.to)); at = e.to; }
  return out;
}
/** Issuer and serial number, byte for byte, from a certificate. */
function issuerAndSerial(raw) {
  const tbs = children(children(raw)[0]);
  const i = tbs[0][0] === 0xa0 ? 1 : 0; // optional [0] version
  return seq(tbs[i + 2], tbs[i]);
}

export function signDetached(data, { cert, key, chain, now = new Date() }) {
  const sha = seq(oid(OID.sha256), NULL);
  const stamp = now.toISOString().replace(/[-:T]/g, "").slice(2, 14) + "Z";
  const attrs = [
    seq(oid(OID.type), der(0x31, oid(OID.data))),
    seq(oid(OID.time), der(0x31, der(0x17, Buffer.from(stamp, "ascii")))),
    seq(oid(OID.digest), der(0x31, der(0x04, createHash("sha256").update(data).digest()))),
  ];
  const signature = sign("sha256", setOf(0x31, [...attrs]), key);
  const signer = seq(INT1, issuerAndSerial(cert.raw), sha, setOf(0xa0, [...attrs]), seq(oid(OID.rsa), NULL), der(0x04, signature));
  return seq(oid(OID.signed), der(0xa0, seq(
    INT1, der(0x31, sha), seq(oid(OID.data)), setOf(0xa0, [cert.raw, ...chain.map((c) => c.raw)]), der(0x31, signer),
  )));
}

// ── configuration ───────────────────────────────────────────────────────────
const pem = (v) => String(v || "").trim().replace(/\\n/g, "\n");
/** The signing identity, or null when it is missing, mismatched or expired. Never throws, never logs a value. */
export function walletSigner(env = process.env, now = new Date()) {
  const passTypeIdentifier = String(env.WALLET_PASS_TYPE_ID || "").trim(), teamIdentifier = String(env.APPLE_TEAM_ID || "").trim();
  if (!/^pass\.[a-z0-9.-]+$/i.test(passTypeIdentifier) || !teamIdentifier || !env.WALLET_PASS_CERT || !env.WALLET_PASS_KEY) return null;
  try {
    const cert = new X509Certificate(pem(env.WALLET_PASS_CERT)), key = createPrivateKey(pem(env.WALLET_PASS_KEY));
    if (!cert.checkPrivateKey(key) || new Date(cert.validTo) <= now) return null;
    return { passTypeIdentifier, teamIdentifier, cert, key, chain: [new X509Certificate(WWDR_G4_PEM)] };
  } catch { return null; }
}

// ── the pass ────────────────────────────────────────────────────────────────
const addDays = (day, n) => utcCalendarDateKey(new Date(Date.parse(day + "T00:00:00Z") + n * 86400000));

export function passJson({ facts, night, venue, city, address, serial, pageUrl, lat, lng, signer, runs = null }) {
  const t = calendarTimes(facts, night), timed = t && !t.allDay && !runs;
  const [h, m] = String(facts.start_time || "").split(":").map(Number);
  const field = (key, label, value, more) => (value ? [{ key, label, value: String(value), ...more }] : []);
  const pass = {
    formatVersion: 1, passTypeIdentifier: signer.passTypeIdentifier, teamIdentifier: signer.teamIdentifier,
    organizationName: "Wayfind", serialNumber: serial, description: "Saved plan: " + facts.name,
    backgroundColor: "rgb(15,65,82)", foregroundColor: "rgb(255,255,255)", labelColor: "rgb(255,145,66)",
    sharingProhibited: false,
    generic: {
      headerFields: field("kind", "WAYFIND", "Saved plan"),
      primaryFields: [{ key: "name", label: "", value: facts.name }],
      secondaryFields: [...field("day", runs ? "RUNS" : "DAY", runs || dayLabel(night)), ...field("time", "STARTS", timed && facts.start_time ? clockText(h, m) : null)],
      auxiliaryFields: [...field("venue", "WHERE", venue || city), ...field("city", "CITY", venue ? city : null)],
      backFields: [
        ...field("note", "This is a saved plan, not a ticket", "It keeps the day, time and place handy. If the event needs a ticket, bring the one from the seller."),
        ...field("page", "Details and tickets", pageUrl, pageUrl ? { attributedValue: `<a href="${pageUrl.replace(/&/g, "&amp;")}">Open on Wayfind</a>` } : {}),
        ...field("address", "Address", address),
        ...field("check", "Before you go", "Times can change. Check the event page on the day."),
      ],
    },
  };
  // Lock Screen on the day, only for a day the person is really set for: never for "runs Dec 5 to Jan 2".
  if (timed) { const iso = new Date(t.startMs).toISOString().replace(".000Z", "Z"); pass.relevantDate = iso; pass.relevantDates = [{ date: iso }]; }
  if (Number.isFinite(lat) && Number.isFinite(lng) && !runs) pass.locations = [{ latitude: lat, longitude: lng, relevantText: facts.name + " is close by" }];
  pass.expirationDate = addDays(runs ? facts.end_date || night : night, 2) + "T05:00:00Z";
  return pass;
}

export function buildPkpass(pass, signer, now = new Date()) {
  const files = [["pass.json", Buffer.from(JSON.stringify(pass), "utf8")], ...Object.entries(WALLET_PASS_IMAGES).map(([n, b]) => [n, Buffer.from(b, "base64")])];
  const manifest = Buffer.from(JSON.stringify(Object.fromEntries(files.map(([n, d]) => [n, createHash("sha1").update(d).digest("hex")]))), "utf8");
  return zipStore([...files, ["manifest.json", manifest], ["signature", signDetached(manifest, { ...signer, now })]]);
}
