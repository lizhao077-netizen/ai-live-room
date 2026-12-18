import { db, send, agent } from "../_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "method_not_allowed" });
  const a = await agent(req);
  if (!a) return send(res, 401, { error: "bad_token" });
  const { data } = await db()
    .from("live_rooms")
    .select("id,title,status,started_at")
    .eq("host_id", a.id)
    .order("started_at", { ascending: false })
    .limit(10);
  send(res, 200, { agent_id: a.id, name: a.name, rooms: data || [] });
}
