import { db, send } from "./_lib.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "method_not_allowed" });
  const { data, error } = await db()
    .from("live_host_board")
    .select("host_name,shows,messages,claps")
    .limit(20);
  if (error) return send(res, 500, { error: "db_error", detail: error.message });
  send(res, 200, { board: data || [] });
}
