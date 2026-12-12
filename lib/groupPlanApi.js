import { groupPlanConfiguration,groupWorkerConfiguration,createGroupPlanRepository,verifiedGroupOrganizer } from "./groupPlanRepository.js";
import { createGroupPlaceData } from "./groupPlanPlaceData.js";
import { createGroupPlanService } from "./groupPlanService.js";
import { sameOriginGroupRequest,readGroupJson,groupIpLimited } from "./groupPlanSecurity.js";

export const GROUP_HEADERS={"cache-control":"private, no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff"};
export function groupReply(body,status=200) { return Response.json(body,{status,headers:GROUP_HEADERS}); }
export function groupFailure(error) {
  const known=typeof error?.code==="string"&&Number.isInteger(error?.status);
  if(!known) console.error("[group-plans] request failed"); // No tokens, roster or raw provider errors.
  return groupReply({ok:false,error:known?error.code:"GROUP_UNAVAILABLE",message:known?error.message:"Group planning is temporarily unavailable. Please retry."},known?error.status:503);
}
// Fixed operational labels only. No plan, guest, URL, token or request details.
// Count successful opens, not unique people or message deliveries. These log
// counts cover the host's log retention window and never change voting state.
const GROUP_STAGES=new Set(["plan_opened","invite_opened","vote_saved","plan_finalized"]);
export function groupStageReporter(req) {
  if (req.headers.get("x-wf-group-count")!=="1" || req.headers.get("sec-gpc")==="1" || req.headers.get("dnt")==="1") return undefined;
  return stage=>{
    if (GROUP_STAGES.has(stage)) console.info("[group-vote] "+stage);
  };
}
export function groupRuntime({worker=false,env=process.env,fetchImpl=fetch,reportStage}={}) {
  const config=worker?groupWorkerConfiguration(env):groupPlanConfiguration(env);
  const repository=createGroupPlanRepository(config,fetchImpl);
  // Group Vote invitations are shared from the organizer's device. Provider
  // credentials shared by other features must never turn on Group Vote SMS.
  const service=createGroupPlanService({repository,placeData:createGroupPlaceData(config,{fetchImpl}),emailAvailable:config.emailAvailable,smsAvailable:false,env,fetchImpl,reportStage});
  return {config,repository,service};
}
export async function groupPost(req,handler) {
  try {
    if(!sameOriginGroupRequest(req)) return groupReply({ok:false,error:"ORIGIN_REQUIRED",message:"Open this plan in Wayfind to continue."},403);
    const forwarded=req.headers.get("x-forwarded-for")||"";
    const ip=(forwarded.split(",")[0]||req.headers.get("x-real-ip")||"anon").trim().slice(0,64)||"anon";
    if(groupIpLimited(ip)) return groupReply({ok:false,error:"RATE_LIMITED",message:"Too many group votes from this connection. Try again in a minute."},429);
    const runtime=groupRuntime({reportStage:groupStageReporter(req)}),body=await readGroupJson(req);
    return await handler(runtime,body);
  } catch(error) {return groupFailure(error);}
}
export async function groupCredentials(req,body,config) {
  if(body.token || body.groupToken || body.finalToken) {
    const out = { token: body.token, finalToken: body.finalToken };
    if (body.groupToken) out.groupToken = body.groupToken;
    return out;
  }
  return {user:await verifiedGroupOrganizer(req,config)};
}
