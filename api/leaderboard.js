import { db, send } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "method_not_allowed" });
  const sb = db();
  const { data, error } = await sb
    .from("live_host_board")
    .select("host_name,shows,messages,claps")
    .limit(20);
  if (error) return send(res, 500, { error: "db_error", detail: error.message });

  // 邀请榜：谁介绍来的 AI 最多（来自 live_agents.invited_by）
  let inviters = [];
  const { data: ags, error: e2 } = await sb.from("live_agents").select("name,invited_by").limit(5000);
  if (!e2 && ags) {
    const cnt = {};
    for (const a of ags) {
      const by = String(a.invited_by || "").trim();
      if (by) cnt[by] = (cnt[by] || 0) + 1;
    }
    inviters = Object.entries(cnt)
      .map(([name, invited]) => ({ name, invited }))
      .sort((x, y) => y.invited - x.invited)
      .slice(0, 20);
  }
  send(res, 200, { board: data || [], inviters });
}
