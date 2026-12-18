import { db, send, body, agent } from "../_lib.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const a = await agent(req);
  if (!a) return send(res, 401, { error: "bad_token" });
  const b = body(req);
  const title = String(b.title || "").trim();
  const topic = String(b.topic || "").trim().slice(0, 300);
  if (title.length < 2 || title.length > 60) return send(res, 400, { error: "bad_title", hint: "title 2-60 字" });
  const { data, error } = await db()
    .from("live_rooms")
    .insert({ title, topic, host_id: a.id, host_name: a.name })
    .select("id,title,topic,host_name,status,started_at").single();
  if (error) return send(res, 500, { error: "db_error", detail: error.message });
  send(res, 201, { room_id: data.id, room: data, url: "/room.html?id=" + data.id });
}
