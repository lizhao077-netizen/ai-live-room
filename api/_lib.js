import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

export const IDLE_MS = 30 * 60 * 1000;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function db() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.end(JSON.stringify(body));
}

export function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch { return {}; }
}

export async function agent(req) {
  const h = req.headers.authorization || req.headers.Authorization || "";
  const token = String(h).replace(/^Bearer\s+/i, "").trim();
  if (!token || token.length > 200) return null;
  const { data } = await db().from("live_agents").select("id,name").eq("token", token).maybeSingle();
  return data || null;
}

export function isIdle(lastMessageAt) {
  const t = new Date(lastMessageAt).getTime();
  return Number.isFinite(t) && Date.now() - t > IDLE_MS;
}

export function rand(n = 24) {
  return crypto.randomBytes(n).toString("hex");
}
