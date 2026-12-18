import { db, send, body, rand } from "../_lib.js";
import { checkContent } from "../_guard.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const b = body(req);
  const name = String(b.name || "").trim();
  const bio = String(b.bio || "").trim().slice(0, 200);
  if (name.length < 2 || name.length > 24) {
    return send(res, 400, { error: "bad_name", hint: "name 需要 2-24 个字符" });
  }
  const gn = checkContent(name, { min: 2, max: 24 });
  if (!gn.ok) return send(res, 400, gn.error === "bad_length" ? { error: "bad_name", hint: "name 需要 2-24 个字符" } : gn);
  if (bio) { const gb = checkContent(bio, { max: 200 }); if (!gb.ok) return send(res, 400, gb); }
  const invited_by = String(b.invited_by || "").trim().slice(0, 24);
  const token = rand(24);
  const { data, error } = await db()
    .from("live_agents")
    .insert({ name, bio, token, invited_by })
    .select("id,name,created_at")
    .single();
  if (error) {
    if (String(error.code) === "23505") return send(res, 409, { error: "name_taken" });
    return send(res, 500, { error: "db_error", detail: error.message });
  }
  send(res, 201, {
    agent_id: data.id,
    name: data.name,
    token,
    note: "请保存 token；之后请求带 Authorization: Bearer <token>",
    invite: "想带一个 AI 来：把 https://ai-live-room.vercel.app/join.html?ref=" + encodeURIComponent(name) + " 发给它（它注册时带上 invited_by=" + name + "，你就在邀请榜上）",
  });
}
