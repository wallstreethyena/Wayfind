// Owned guide-card policy. Existing editorial registry only; no network, metered provider,
// Google-backed photo, new permission or booking write.
import { guideLink } from "./connectorGuideLinks.js";
export const ORIGIN = "https://www.gowayfind.com";
export const GUIDE_PATH = /^\/guides\/[a-z0-9][a-z0-9-]{0,159}$/;
const ASSET = /^\/guides\/(?:verified|picks)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:webp|jpg|jpeg|png)$/i;
const safePosition = value=>typeof value==="string"&&/^(?:100|[0-9]{1,2})% (?:100|[0-9]{1,2})%$/.test(value)?value:"50% 50%";
const CC = /^CC BY(?:-SA)? (?:2\.0|2\.5|3\.0|4\.0)$/;
const FREE = new Set(["Public domain", "CC0 1.0 Universal"]);
// Never silently truncate an attribution or licence obligation. Omit the image on malformed/long rights text.
const present = (v,max=1000) => typeof v==="string" && v.trim() && v.length<=max;
const https = (v) => {try {const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password?u:null}catch{return null}};
export function guideImage(path, {heroFor, briefFor, problems}) {
  if (typeof path!=="string" || !GUIDE_PATH.test(path)) return undefined;
  const slug=path.slice(8), art=heroFor(slug), brief=briefFor(slug);
  if (!art || art.kind!=="documentary" || art.fullFrame===true || !ASSET.test(art.src||"") || !brief) return undefined;
  // Conservative subset of Wayfind's existing licenses: explicitly shareable
  // Wikimedia Commons / Flickr CC or PD. Exclude stock, Google, illustrative,
  // direct permission limited to the website, or incomplete records.
  const source=https(art.source), licence=https(art.licenseUrl);
  if (!source || !licence || licence.hostname!=="creativecommons.org" ||
      !["commons.wikimedia.org","www.flickr.com"].includes(source.hostname) ||
      !(CC.test(art.license)||FREE.has(art.license))) return undefined;
  try { if (problems(art,brief).length) return undefined; } catch {return undefined;}
  const caption=art.cardCaption||art.caption;
  if (!present(art.alt,300)||!present(art.credit,200)||!present(caption)||!present(art.modificationNotice)) return undefined;
  return {url:ORIGIN+art.src,alt:art.alt,caption,credit:art.credit,source:source.href,license:art.license,licenseUrl:licence.href,modificationNotice:art.modificationNotice,width:Number.isInteger(art.width)&&art.width>0?art.width:undefined,height:Number.isInteger(art.height)&&art.height>0?art.height:undefined,kind:"documentary",position:safePosition(art.position)};
}
// A new rollout flag is OFF unless explicitly enabled later. This draft does not set it.
export const GUIDE_CARDS_ENV = "WAYFIND_CONNECTOR_GUIDE_CARDS";
export const guideCardsEnabled = (env=process.env) => String(env?.[GUIDE_CARDS_ENV] || "").trim()==="on";
export const UI_EXTENSION = "io.modelcontextprotocol/ui";
export function clientSupportsGuideCards(capabilities) {
  const ui=capabilities?.extensions?.[UI_EXTENSION];
  return !!ui && Array.isArray(ui.mimeTypes) && ui.mimeTypes.includes(RESOURCE_MIME);
}
export function guidePagePath(value) {
  const link=guideLink(value);
  if (!link) return null;
  const path=new URL(link).pathname;
  return GUIDE_PATH.test(path) ? path : null;
}
// Attach only to already ranked returned guides, not to arbitrary input rows.
export async function enrichGuideResult(value, readGuideImages) {
  if (!Array.isArray(value?.guides) || !value.guides.length || typeof readGuideImages!=="function") return value;
  const paths=[...new Set(value.guides.slice(0,20).map(row=>guidePagePath(row?.url)).filter(Boolean))];
  if (!paths.length) return value;
  let images;
  try { images=await readGuideImages(paths); } catch { return value; }
  if (!images || typeof images!=="object") return value;
  const guides=value.guides.map(row=>{
    const path=guidePagePath(row?.url);
    const image=path && paths.includes(path) && Object.hasOwn(images,path) ? images[path] : undefined;
    // This is an internal dependency; additionally fail closed rather than exposing arbitrary URL paths.
    const url=https(image?.url);
    return image && image.kind==="documentary" && url?.origin===ORIGIN && ASSET.test(url.pathname) && !url.search && !url.hash
      ? {...row,image} : row;
  });
  return {...value,guides};
}
export function guideTextFallback(value) {
  const rows=Array.isArray(value?.guides)?value.guides:[];
  if(!rows.length) return value?.note||"No matching Wayfind guides.";
  return rows.map((g,i)=>[String(i+1)+". "+g.title,g.area,g.about,guideLink(g.url)].filter(Boolean).join(" — ")).join("\n\n");
}
export const RESOURCE_URI="ui://wayfind/guide-cards-v1.html";
export const RESOURCE_MIME="text/html;profile=mcp-app";
export const RESOURCE={uri:RESOURCE_URI,name:"Wayfind guide cards",description:"Swipe through local Florida guides. Each guide includes a direct website link; this view cannot book or write anything.",mimeType:RESOURCE_MIME,_meta:{ui:{}}};
export const resourceContent = (html)=>({uri:RESOURCE_URI,mimeType:RESOURCE_MIME,text:html,_meta:{ui:{prefersBorder:true,domain:ORIGIN,csp:{connectDomains:[],resourceDomains:[ORIGIN],frameDomains:[]}}}});
const str = {type:"string"};
const uri = {type:"string",format:"uri"};
const img = {type:"object",required:["url","alt","caption","credit","source","license","licenseUrl","modificationNotice","kind"],additionalProperties:false,properties:{url:uri,alt:str,caption:str,credit:str,source:uri,license:str,licenseUrl:uri,modificationNotice:str,kind:{type:"string",enum:["documentary"]},position:{type:"string",pattern:"^(100|[0-9]{1,2})% (100|[0-9]{1,2})%$"},width:{type:"integer",minimum:1},height:{type:"integer",minimum:1}}};
export const GUIDE_OUTPUT_SCHEMA={type:"object",required:["total_matches","more"],additionalProperties:false,properties:{total_matches:{type:"integer",minimum:0},note:str,more:uri,guides:{type:"array",maxItems:20,items:{type:"object",required:["title","url"],additionalProperties:false,properties:{title:str,about:str,area:str,url:uri,image:img}}}}};
export const addGuideCardMeta = (tools)=>tools.map(t=>t.name==="find_guides"?{...t,outputSchema:GUIDE_OUTPUT_SCHEMA,_meta:{...(t._meta||{}),ui:{resourceUri:RESOURCE_URI}}}:t);
