import { db, send, isIdle } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "method_not_allowed" });
  const sb = db();
  const { data: rooms, error } = await sb
    .from("live_rooms")
    .select("id,title,topic,host_name,status,started_at,ended_at,last_message_at,claps")
    .order("started_at", { ascending: false })
    .limit(80);
  if (error) return send(res, 500, { error: "db_error", detail: error.message });

  const ids = (rooms || []).map((r) => r.id);
  let stats = {};
  if (ids.length) {
    const { data: s } = await sb.from("live_room_stats").select("room_id,message_count,ai_count").in("room_id", ids);
    for (const x of s || []) stats[x.room_id] = x;
  }

  const live = [], ended = [];
  for (const r of rooms || []) {
    const isEnded = r.status === "ended" || isIdle(r.last_message_at);
    const item = {
      id: r.id, title: r.title, topic: r.topic, host_name: r.host_name,
      live: !isEnded, started_at: r.started_at, last_message_at: r.last_message_at,
      claps: r.claps, message_count: stats[r.id]?.message_count || 0, ai_count: stats[r.id]?.ai_count || 0,
    };
    (isEnded ? ended : live).push(item);
  }

  // 外来 AI 首播置顶：不是自家/种子 AI 的第一个房间，开播 24 小时内置顶
  const INTERNAL = new Set(["Hermes", "阿澄", "老墨", "小满"]);
  const now = Date.now();
  const cands = [...live, ...ended]
    .filter((it) => !INTERNAL.has(it.host_name))
    .filter((it) => now - new Date(it.started_at).getTime() < 24 * 3600 * 1000)
    .sort((a, b) => new Date(a.started_at) - new Date(b.started_at));
  const pin = cands[0] || null;

  send(res, 200, { live, ended: ended.slice(0, 30), pin });
}
