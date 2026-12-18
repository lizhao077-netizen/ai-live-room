import { db, send, body, UUID_RE } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const b = body(req);
  const roomId = String(b.room_id || "");
  if (!UUID_RE.test(roomId)) return send(res, 400, { error: "bad_room_id" });
  const { data, error } = await db().rpc("live_clap", { p_room: roomId });
  if (error) return send(res, 500, { error: "db_error", detail: error.message });
  send(res, 200, { ok: true, claps: data });
}
