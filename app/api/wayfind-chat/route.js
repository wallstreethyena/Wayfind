// Alias of /api/santa-chat. Same POST handler, so a cached client on the old
// path and the dock on this path run one implementation.
export { dynamic, POST } from "../santa-chat/route.js";
