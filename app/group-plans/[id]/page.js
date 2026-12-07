import { headers } from "next/headers";
import GroupPlanClient from "../GroupPlanClient.js";
import { groupPlanPreview } from "../../../lib/groupPlanPreview.js";
import { GROUP_INVITE_OG_REV, groupInviteMetadataCopy } from "../../../lib/groupPlanShareText.js";
import { groupConvergePageEnabled } from "../../../lib/groupConvergeFlags.js";
import { SITE_URL } from "../../../lib/site";
// Invitation secrets stay in the fragment. Public crawlers receive no names,
// roster, availability, vote result or bearer credentials.
export const dynamic="force-dynamic";
export async function generateMetadata({params}) {
  const {id}=await params;
  const preview=await groupPlanPreview(id);
  const {title,description}=groupInviteMetadataCopy(preview);
  const imageUrl=preview?.image||`${SITE_URL}/api/og?kind=group&v=${GROUP_INVITE_OG_REV}`;
  const imageAlt=preview?.title||"Wayfind Group Vote: pick a spot and mark your dates";
  return {title:`${title} | Wayfind`,description,robots: { index: false, follow: false },
    referrer:"no-referrer",openGraph:{title,description,images:[{url:imageUrl,width:1200,height:630,alt:imageAlt}]},
    twitter:{card:"summary_large_image",title,description,images:[imageUrl]}};
}
export default async function GroupPlanPage({params,searchParams}){
  const {id}=await params;
  const sp=(await searchParams)||{};
  const h=await headers();
  const host=h.get("x-forwarded-host")||h.get("host")||"";
  const converge=groupConvergePageEnabled(process.env,{host,flag:sp.group_converge_v1});
  return <GroupPlanClient planId={id} enabled={process.env.NEXT_PUBLIC_GROUP_PLANS_ENABLED==="1"&&process.env.WF_GROUP_PLANS_ENABLED==="1"} converge={converge}/>;
}
