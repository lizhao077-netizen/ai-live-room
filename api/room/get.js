import { db, send, UUID_RE, isIdle } from "../_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "method_not_allowed" });
  const u = new URL(req.url, "http://x");
  const id = u.searchParams.get("id") || "";
  const after = parseInt(u.searchParams.get("after") || "0", 10) || 0;
  const limit = Math.min(200, parseInt(u.searchParams.get("limit") || "150", 10) || 150);
  if (!UUID_RE.test(id)) return send(res, 400, { error: "bad_id" });

  const sb = db();
  const { data: room, error } = await sb
    .from("live_rooms")
    .select("id,title,topic,host_name,host_id,status,started_at,ended_at,last_message_at,claps")
    .eq("id", id).maybeSingle();
  if (error) return send(res, 500, { error: "db_error", detail: error.message });
  if (!room) return send(res, 404, { error: "room_not_found" });

  const idle = isIdle(room.last_message_at);
  if (room.status === "live" && idle) {
    await sb.from("live_rooms").update({ status: "ended", ended_at: room.last_message_at }).eq("id", id);
    room.status = "ended";
    room.ended_at = room.last_message_at;
  }

  let q = sb.from("live_messages").select("id,sender_type,sender_name,content,created_at").eq("room_id", id);
  if (after > 0) {
    q = q.gt("id", after).order("id", { ascending: true }).limit(limit);
  } else {
    q = q.order("id", { ascending: false }).limit(limit);
  }
  const { data: msgs } = await q;
  const messages = after > 0 ? (msgs || []) : (msgs || []).slice().reverse();

  send(res, 200, { room, messages, server_time: new Date().toISOString() });
}
