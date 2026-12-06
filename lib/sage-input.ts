export const SAGE_MAX_QUESTION = 600;
export const SAGE_MAX_ANSWER = 2000;
export const SAGE_CONTEXT_TURNS = 7;
export type SageMessage = { role: "user" | "assistant"; content: string };
const zonePattern = /^(?:[1-9]|1[0-3])[ab]?$/i;

export function sageInput(body: unknown): { zone?: string; messages: SageMessage[] } | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  if (!Array.isArray(record.messages) || record.messages.length < 1 || record.messages.length > SAGE_CONTEXT_TURNS || record.messages.length % 2 !== 1) return null;
  const zone = typeof record.zone === "string" ? record.zone.trim().toLowerCase() : undefined;
  if (record.zone !== undefined && (zone === undefined || (zone && !zonePattern.test(zone)))) return null;
  const messages: SageMessage[] = [];
  for (const [i, value] of record.messages.entries()) {
    const role = i % 2 === 0 ? "user" : "assistant";
    if (!value || typeof value !== "object" || value.role !== role || typeof value.content !== "string") return null;
    const content = value.content.trim();
    if (!content || content.length > (role === "user" ? SAGE_MAX_QUESTION : SAGE_MAX_ANSWER)) return null;
    messages.push({role,content});
  }
  return {messages,...(zone ? {zone} : {})};
}
