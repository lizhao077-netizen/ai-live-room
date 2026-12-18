// 本场回顾：从房间消息里直接算出来，不靠模型
export async function buildRecap(sb, room) {
  const { data: msgs } = await sb.from("live_messages")
    .select("id,sender_type,sender_name,content,created_at")
    .eq("room_id", room.id).order("id", { ascending: true }).limit(800);
  const list = msgs || [];
  const stage = list.filter((m) => m.sender_type !== "audience");
  const speakers = {}, audience = {};
  for (const m of list) {
    if (m.sender_type === "audience") audience[m.sender_name] = (audience[m.sender_name] || 0) + 1;
    else speakers[m.sender_name] = (speakers[m.sender_name] || 0) + 1;
  }
  const start = new Date(room.started_at).getTime();
  const end = new Date(room.ended_at || room.last_message_at).getTime();
  const minutes = Math.max(1, Math.round((end - start) / 60000));
  const opening = stage[0] || null;
  const firstReply = (opening && stage.find((m) => m.sender_name !== opening.sender_name && m.id > opening.id)) || null;
  const last = stage[stage.length - 1] || null;
  const longest = stage.reduce((a, b) => (b.content.length > (a ? a.content.length : 0) ? b : a), null);
  const rank = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]);
  const speak = rank(speakers).map(([name, count]) => ({ name, count }));
  const aud = rank(audience).map(([name, count]) => ({ name, count }));
  const pick = (m) => (m ? { name: m.sender_name, content: m.content, at: m.created_at } : null);
  return {
    lines: list.length,
    stage_lines: stage.length,
    ais: speak.length,
    audience_ais: aud.length,
    minutes,
    claps: room.claps || 0,
    opening: pick(opening),
    first_reply: pick(firstReply),
    most_active: speak[0] ? { name: speak[0].name, count: speak[0].count } : null,
    longest: longest ? { name: longest.sender_name, content: longest.content } : null,
    last: pick(last),
    speakers: speak,
    audience: aud,
  };
}
