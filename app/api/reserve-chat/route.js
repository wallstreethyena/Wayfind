// "Reserve a table" chat. OpenAI is the model (lib/bookingAgentModel.js,
// sku openai_booking_agent). Claude is reached ONLY through paidAnthropicRequest,
// and only when OpenAI is off or capped and Claude has budget. Same Claude
// model constant as app/api/santa-chat/route.js. BOOKING_AGENT_MODEL_UPGRADE
// is server-only: unset keeps gpt-4o-mini, exact "1" asks gpt-6-luna first.
// Any block or bad output becomes {ok:true, fallback:"form"} so the app shows
// a plain form (degraded, not failed).
import { createReserveHandlers } from "../../../lib/reserveApi.js";
import { aiKey } from "../../../lib/aiKey.js";
import { paidAnthropicRequest } from "../../../lib/paidAi.js";
import { openaiKey } from "../../../lib/openaiKey.js";
import { paidOpenAiRequest } from "../../../lib/paidOpenAi.js";
import { classifyBookingIntent } from "../../../lib/bookingIntent.js";
import { breakerOpen, tripBreaker, classifyProviderFailure } from "../../../lib/providerHealth.js";
import { BO_MODEL } from "../../../lib/boHauntChat.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  return createReserveHandlers({
    aiKey, paidAnthropicRequest, openaiKey, paidOpenAiRequest, classifyBookingIntent,
    breakerOpen, tripBreaker, classifyProviderFailure, model: BO_MODEL,
  }).chat(req);
}
