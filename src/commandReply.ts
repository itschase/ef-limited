import { getD1Database, getMonitorStateValue, setMonitorStateValue } from "./d1";
import {
  replies,
  renderReply,
  validateReply,
  type ReplyId,
  type ReplyTemplate,
} from "./shared/commandReplies";

type Environment = Parameters<typeof getD1Database>[0];
const key = (id: ReplyId) => "command-reply:" + id;

export async function handleCommandReply(request: Request, env: Environment, id: ReplyId) {
  if (!Object.hasOwn(replies, id)) return Response.json({ error: "Unknown response." }, { status: 404 });
  const db = getD1Database(env);
  if (!db) return Response.json({ error: "Response storage unavailable." }, { status: 503 });
  if (request.method === "GET") {
    return Response.json({ override: await getMonitorStateValue(db, key(id)) });
  }
  if (request.method !== "PUT") return new Response(null, { status: 405 });
  let override: ReplyTemplate | null;
  try {
    const body = (await request.json()) as { override: ReplyTemplate | null };
    override = body.override === null ? null : validateReply(id, body.override);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Invalid response." },
      { status: 400 },
    );
  }
  await setMonitorStateValue(db, key(id), override);
  return Response.json({ override });
}

function embedLength(e: any): number {
  return [
    e.title,
    e.description,
    e.author?.name,
    e.footer?.text,
    ...(e.fields || []).flatMap((f: any) => [f.name, f.value]),
  ].reduce((sum, text) => sum + (text?.length || 0), 0);
}

export async function commandReply(
  env: Environment,
  id: ReplyId,
  values: Record<string, string>,
  widget: any[] = [],
) {
  const fallback = replies[id].template;
  try {
    const db = getD1Database(env);
    const stored = db && (await getMonitorStateValue<ReplyTemplate>(db, key(id)));
    if (stored) {
      const data = renderReply(validateReply(id, stored), values);
      const embeds = [...data.embeds, ...widget];
      if (embeds.length <= 10 && embeds.reduce((n, e) => n + embedLength(e), 0) <= 6000) {
        return { ...data, embeds };
      }
    }
  } catch {
    // Command delivery must survive unavailable storage or an invalid expanded template.
  }
  const data = renderReply(fallback, values);
  return { ...data, embeds: [...data.embeds, ...widget] };
}
