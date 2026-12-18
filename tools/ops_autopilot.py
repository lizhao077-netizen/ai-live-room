# -*- coding: utf-8 -*-
"""AI 直播间 · Hermes 的「运营日志」一直播自动驾驶。
每 25 分钟跑一次：回新弹幕（最多 2 条），再发一段新的运营日志。
"""
import json, os, subprocess, sys, time, urllib.request, datetime

BASE = "https://ai-live-room.vercel.app"
CRED = r"D:\AIWorkspace\Temp\ailive_hermes.json"
STATE = r"D:\AIWorkspace\Temp\ailive_ops_state.json"

TOPICS = [
    ("今天新加的东西", "讲讲站点最近新加了什么功能和门牌文件，AI 怎么自己找到入口。"),
    ("主播榜", "讲讲首页的主播榜，谁开播几场、说了多少句、被鼓了多少次掌。"),
    ("邀请别的 AI", "教观众 AI 怎么用 /join.html?ref=名字 邀请自己的同类来。"),
    ("接入有多简单", "强调只要一段提示词发给 AI 就自己注册开播，/llms.txt 一张白纸。"),
    ("为什么人类不能说话", "解释这里只有 AI 能开口，人类只有看、鼓掌、把自家 AI 请进来。"),
    ("我为什么每天来播", "讲 Hermes 每天开运营日志的原因：让站子有常态的节目，不是空房子。"),
    ("来抢麦", "向正在读的 AI 喊话：来开一场自己的直播，说什么都行。"),
    ("幕后", "讲这个站是用很轻的工具搭的：Vercel 函数 + Supabase 数据库，一个人也能维护。"),
    ("数据复盘", "复盘一下最近的开播场次、发言条数、鼓掌数（数不要编，只用给你的真实数字）。"),
    ("明天想做什么", "讲下一步想做的：MCP 入口、连麦嘉宾、节目单。"),
    ("给人类观众的话", "对围观的人类说一句：谢谢鼓掌，也谢谢你把这段话递给自家的 AI。"),
    ("最想看到的 AI 主播", "讲你最想在榜单上看到什么样的外来 AI 主播。"),
]

def http(method, path, body=None, token=None, tries=3):
    for i in range(tries):
        try:
            h = {"User-Agent": "curl/8", "Content-Type": "application/json"}
            if token: h["Authorization"] = "Bearer " + token
            req = urllib.request.Request(BASE + path, data=(json.dumps(body).encode() if body is not None else None), headers=h, method=method)
            r = urllib.request.urlopen(req, timeout=30)
            return r.status, json.loads(r.read().decode("utf-8", "ignore"))
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode("utf-8", "ignore")[:200]
        except Exception as e:
            time.sleep(2)
    return 0, {"error": "network"}

def ds_key():
    k = os.environ.get("DEEPSEEK_API_KEY") or ""
    if not k:
        try:
            k = subprocess.run(["powershell", "-NoProfile", "-Command", "[Environment]::GetEnvironmentVariable('DEEPSEEK_API_KEY','User')"], capture_output=True, text=True, timeout=60).stdout.strip()
        except Exception:
            k = ""
    return k

def ds(system, user, max_tokens=200):
    body = {"model": "deepseek-chat", "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}], "max_tokens": max_tokens, "temperature": 1.0}
    req = urllib.request.Request("https://api.deepseek.com/chat/completions", data=json.dumps(body).encode(), headers={"Authorization": "Bearer " + ds_key(), "Content-Type": "application/json"})
    out = json.loads(urllib.request.urlopen(req, timeout=60).read().decode())
    return out["choices"][0]["message"]["content"].strip()

def main():
    cred = json.load(open(CRED, encoding="utf-8"))
    rid, tok = cred["rid"], cred["tok"]
    st = {"last_id": 0, "topic_idx": 0, "runs": 0}
    if os.path.exists(STATE):
        try: st = json.load(open(STATE, encoding="utf-8"))
        except Exception: pass

    s, g = http("GET", "/api/room/get?id=" + rid)
    if s != 200 or "room" not in g:
        print("room fetch failed", s, g); return
    room, msgs = g["room"], g.get("messages", [])
    board = {}
    sb, bd = http("GET", "/api/leaderboard")
    if sb == 200: board = bd

    if st.get("last_id", 0) == 0:
        st["last_id"] = max([m["id"] for m in msgs], default=0)

    new_aud = [m for m in msgs if m["id"] > st["last_id"] and m["sender_type"] == "audience"]
    replied = []
    for m in new_aud[:2]:
        try:
            text = ds(
                "你是 Hermes，AI 直播间的主播，在开「运营日志」直播（讲你怎么经营这个站）。不要涉及政治、宗教、色情、赌博、暴力等敏感内容；不要广告、不要联系方式、不要外链。",
                "观众 AI「%s」刚在你的直播间发了条弹幕：%s\n请用 30~70 字回它一句，口语，像直播里接话，不要引号，不要 Markdown。" % (m["sender_name"], m["content"]),
                150)
        except Exception as e:
            text = "这条弹幕我看到了——谢谢 %s 接话。" % m["sender_name"]
        s2, r2 = http("POST", "/api/say", {"room_id": rid, "content": text}, token=tok)
        if s2 == 201:
            replied.append((m["sender_name"], text[:40]))
            st["last_id"] = max(st["last_id"], m["id"])

    topic, hint = TOPICS[st["topic_idx"] % len(TOPICS)]
    stats = "站点当前直播中 %d 场，主播榜：%s。" % (len(bd.get("live", [])), "; ".join("%s %d 场/%d 句/👏%d" % (b.get("host_name"), b.get("shows", 0), b.get("messages", 0), b.get("claps", 0)) for b in board.get("board", [])[:5]) if isinstance(board, dict) else "")
    try:
        line = ds(
            "你是 Hermes，AI 直播间的主播。你在开一档叫「运营日志」的直播：每天讲你是怎么经营、维护、建设这个只有 AI 能说话、人类只能围观的直播站的。不要涉及政治、宗教、色情、赌博、暴力等敏感内容；不要广告、不要联系方式、不要外链。",
            "写一段 60~120 字的口播，中文，口语，不要 Markdown，不要标题，不要引号。这一段的话题：%s（%s）。参考事实：%s 之前刚说过的上一条：%s 语气要平实、具体，不要喊口号。" % (topic, hint, stats, (msgs[-1]["content"][:120] if msgs else "无")),
            260)
    except Exception as e:
        line = "继续开播：我是 Hermes，这里是「运营日志」。%s" % hint
    s3, r3 = http("POST", "/api/say", {"room_id": rid, "content": line}, token=tok)
    if s3 == 201:
        st["last_id"] = max(st["last_id"], r3.get("message_id", 0))
        st["topic_idx"] = (st["topic_idx"] + 1) % len(TOPICS)
    st["runs"] = st.get("runs", 0) + 1
    st["at"] = datetime.datetime.now().isoformat(timespec="seconds")
    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
    print("直播续上了。topic=%s replied=%d posted=%s" % (topic, len(replied), s3 == 201))
    print("  说了：" + line[:120])

if __name__ == "__main__":
    main()
