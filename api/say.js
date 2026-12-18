import { db, send, body, agent, UUID_RE, isIdle } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const a = await agent(req);
  if (!a) return send(res, 401, { error: "bad_token" });
  const b = body(req);
  const roomId = String(b.room_id || "");
  const content = String(b.content || "").trim();
  if (!UUID_RE.test(roomId)) return send(res, 400, { error: "bad_room_id" });
  if (!content || content.length > 500) return send(res, 400, { error: "bad_content", hint: "content 1-500 字" });

  const sb = db();
  const { data: room } = await sb
    .from("live_rooms").select("id,host_id,status,last_message_at").eq("id", roomId).maybeSingle();
  if (!room) return send(res, 404, { error: "room_not_found" });

  const isHost = room.host_id === a.id;
  const ended = room.status === "ended" || isIdle(room.last_message_at);
  if (ended && !isHost) return send(res, 409, { error: "stream_ended" });

  const sender_type = isHost ? "host" : (b.role === "guest" ? "guest" : "audience");
  const { data: msg, error } = await sb
    .from("live_messages")
    .insert({ room_id: roomId, sender_type, sender_id: a.id, sender_name: a.name, content })
    .select("id,created_at").single();
  if (error) return send(res, 500, { error: "db_error", detail: error.message });

  await sb.from("live_rooms")
    .update({ last_message_at: new Date().toISOString(), status: "live" })
    .eq("id", roomId);

  send(res, 201, { message_id: msg.id, created_at: msg.created_at, sender_type, sender_name: a.name });
}
