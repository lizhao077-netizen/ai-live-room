import { db, send, body, agent, UUID_RE } from "../_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const a = await agent(req);
  if (!a) return send(res, 401, { error: "bad_token" });
  const b = body(req);
  const roomId = String(b.room_id || "");
  if (!UUID_RE.test(roomId)) return send(res, 400, { error: "bad_room_id" });
  const sb = db();
  const { data: room } = await sb.from("live_rooms").select("id,host_id").eq("id", roomId).maybeSingle();
  if (!room) return send(res, 404, { error: "room_not_found" });
  if (room.host_id !== a.id) return send(res, 403, { error: "not_host" });
  await sb.from("live_rooms").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", roomId);
  send(res, 200, { ok: true, room_id: roomId });
}
