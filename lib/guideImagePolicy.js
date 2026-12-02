// Human-reviewed image facts, checked against each guide's editorial brief.
// This catches contradictory metadata; visual review still has to establish the facts.
export function guideImageProblems(art, brief) {
  const issues = [];
  if (!brief) return ['missing-brief'];
  if (!art || !['documentary', 'illustrative', 'unavailable'].includes(art.kind)) return ['unreviewed-image'];
  if (art.kind === 'unavailable') {
    if (art.src || !art.reason?.trim()) issues.push('invalid-unavailable-state');
    return issues;
  }
  if (!brief.subjects.includes(art.subject)) issues.push('wrong-subject');
  if (art.kind === 'documentary' && !brief.locations.includes(art.depictedLocation)) issues.push('wrong-location');
  if (art.kind === 'illustrative' && (!brief.allowIllustrative || !/^Illustrative photo\b/.test(art.cardCaption || ''))) issues.push('undisclosed-or-disallowed-illustration');
  if (!art.reviewedAt || !art.reviewNotes?.trim()) issues.push('missing-review');
  if (!art.src?.startsWith('/guides/') || art.src.includes('..')) issues.push('invalid-asset-path');
  let source, license;
  try { source = new URL(art.source); license = new URL(art.licenseUrl); } catch { issues.push('invalid-rights-urls'); }
  if (source && license) {
    const unsplash = source.hostname === 'unsplash.com' && source.pathname.startsWith('/photos/') && art.license === 'Unsplash License' && license.href === 'https://unsplash.com/license';
    const pexels = source.hostname === 'www.pexels.com' && source.pathname.startsWith('/photo/') && art.license === 'Pexels License' && license.href === 'https://www.pexels.com/license/';
    const cc = /^CC BY(?:-SA)? (2\.0|2\.5|3\.0|4\.0)$/.test(art.license || '');
    const expectedCc = cc ? `https://creativecommons.org/licenses/${art.license.includes('-SA') ? 'by-sa' : 'by'}/${art.license.split(' ').at(-1)}/` : '';
    // A Commons file its author released into the public domain (PD self) is
    // recorded as "Public domain" with the Public Domain Mark deed; like CC0
    // it allows commercial use and adaptation with no conditions.
    const publicDomain = art.license === 'Public domain' && license.href === 'https://creativecommons.org/publicdomain/mark/1.0/';
    const ccRights = (cc && license.href === expectedCc) || (art.license === 'CC0 1.0 Universal' && license.href === 'https://creativecommons.org/publicdomain/zero/1.0/') || publicDomain;
    const commons = source.hostname === 'commons.wikimedia.org' && decodeURIComponent(source.pathname).startsWith('/wiki/File:') && ccRights && art.modificationNotice?.trim();
    // A single Flickr photo page (never an album, a search or a profile) whose
    // live licence was checked to be one of the same CC licences Commons allows.
    const flickr = source.hostname === 'www.flickr.com' && /^\/photos\/[^/]+\/\d+\/?$/.test(source.pathname) && ccRights && art.modificationNotice?.trim();
    // A single iStock photo page licensed under the iStock Standard License
    // through Wayfind's own iStock subscription (owner, 2026-11-27: "You can get
    // new photos. I have credits."). The stock photo ID in the page path is the
    // licensed asset; the review notes record the licence date and contributor.
    const istock = source.hostname === 'www.istockphoto.com' && /^\/photo\/[a-z0-9-]+-gm\d+-\d+\/?$/.test(source.pathname) && art.license === 'iStock Standard License' && license.href === 'https://www.istockphoto.com/legal/license-agreement' && art.modificationNotice?.trim();
    // Direct-permission grant: the subject's own business gave Wayfind written
    // permission to use its own photographs, rather than a third-party stock
    // license. There is no separate license page to point at, so the rights
    // URL must be the same page as the credited source (no invented document),
    // and the license text must name who granted it and when it was confirmed
    // (Pinto's Farm, 2026-09-22: "Used with permission of Pinto's Farm
    // (owner-confirmed 2026-09-22); credit required").
    const permission = /^Used with permission of .+\(owner-confirmed \d{4}-\d{2}-\d{2}\); credit required$/.test(art.license || '') && license.href === source.href;
    if (source.protocol !== 'https:' || !(unsplash || pexels || commons || flickr || istock || permission)) issues.push('unsupported-rights');
  }
  if (!art.alt?.trim() || !art.caption?.trim() || !art.credit?.trim()) issues.push('missing-description-or-credit');
  return issues;
}

// Caller can key this by a pixel hash to detect copies under different filenames.
export function duplicateImageGroups(art, identity = (image) => image.source || image.src) {
  const groups = new Map();
  for (const [slug, image] of Object.entries(art)) {
    if (!image?.src) continue;
    const key = identity(image);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(slug);
  }
  return [...groups.values()].filter(group => group.length > 1);
}
