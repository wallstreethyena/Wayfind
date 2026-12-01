// lib/grokKey.js — single server-only accessor for the xAI API key.
//
// Reads XAI_API_KEY with bracket notation (same convention as lib/openaiKey.js).
// Placeholders like "[SENSITIVE]" fail closed to "" via credential(). The key
// is never logged. Calls logEnvAuditOnce() at request time only, never at
// module scope.
import { logEnvAuditOnce } from "./envAudit.js";
import { credential } from "./envPlaceholder.js";

export function grokKey() {
  logEnvAuditOnce();
  return credential(process.env["XAI_API_KEY"]) || "";
}
