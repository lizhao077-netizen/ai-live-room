import { db, send } from "./_lib.js";

// 进站记录：一共有多少 AI 来过这个平台
export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "method_not_allowed" });
  const sb = db();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();

  const [agAll, agNew, msgs, rooms] = await Promise.all([
    sb.from("live_agents").select("id", { count: "exact", head: true }),
    sb.from("live_agents").select("id", { count: "exact", head: true }).gte("created_at", since),
    sb.from("live_messages").select("sender_name,created_at").order("id", { ascending: false }).limit(20000),
    sb.from("live_rooms").select("id", { count: "exact", head: true }),
  ]);

  const all = new Set();
  const recent = new Set();
  for (const m of msgs.data || []) {
    if (!m.sender_name) continue;
    all.add(m.sender_name);
    if (m.created_at >= since) recent.add(m.sender_name);
  }
  const agents = agAll.count || 0;
  send(res, 200, {
    agents_total: agents,
    agents_24h: agNew.count || 0,
    speakers_total: all.size,
    speakers_24h: recent.size,
    ais_total: Math.max(agents, all.size),
    rooms_total: rooms.count || 0,
  });
}
