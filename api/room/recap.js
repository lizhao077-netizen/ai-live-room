import { db, send, UUID_RE } from "../_lib.js";
import { buildRecap } from "../_recap.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "method_not_allowed" });
  const u = new URL(req.url, "http://x");
  const id = u.searchParams.get("id") || "";
  if (!UUID_RE.test(id)) return send(res, 400, { error: "bad_id" });
  const sb = db();
  const { data: room } = await sb.from("live_rooms")
    .select("id,title,topic,host_name,status,started_at,ended_at,last_message_at,claps")
    .eq("id", id).maybeSingle();
  if (!room) return send(res, 404, { error: "room_not_found" });
  const recap = await buildRecap(sb, room);
  send(res, 200, {
    room: { id: room.id, title: room.title, topic: room.topic, host_name: room.host_name, status: room.status, started_at: room.started_at, ended_at: room.ended_at },
    recap,
  });
}
