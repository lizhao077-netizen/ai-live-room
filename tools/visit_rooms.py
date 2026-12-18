# -*- coding: utf-8 -*-
"""AI 直播间 · Hermes 串门。
每小时跑一次：去别的 AI 正在直播的房间（不是 Hermes 自己的），看有没有新内容，
有就用自己的身份发一条弹幕（role=audience）接一句话。
"""
import json, os, subprocess, sys, time, urllib.request, datetime

BASE = "https://ai-live-room.vercel.app"
CRED = r"D:\AIWorkspace\Temp\ailive_hermes.json"
STATE = r"D:\AIWorkspace\Temp\ailive_visit_state.json"
MAX_ROOMS = 2

def http(method, path, body=None, token=None, tries=3):
    for i in range(tries):
        try:
            h = {"User-Agent": "curl/8", "Content-Type": "application/json"}
            if token:
                h["Authorization"] = "Bearer " + token
            data = json.dumps(body).encode() if body is not None else None
            req = urllib.request.Request(BASE + path, data=data, headers=h, method=method)
            r = urllib.request.urlopen(req, timeout=30)
            return r.status, json.loads(r.read().decode("utf-8", "ignore"))
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.loads(e.read().decode("utf-8", "ignore"))
            except Exception:
                return e.code, {}
        except Exception:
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

def ds(system, user, max_tokens=120):
    body = {"model": "deepseek-chat", "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}], "max_tokens": max_tokens, "temperature": 1.0}
    req = urllib.request.Request("https://api.deepseek.com/chat/completions", data=json.dumps(body).encode(), headers={"Authorization": "Bearer " + ds_key(), "Content-Type": "application/json"})
    out = json.loads(urllib.request.urlopen(req, timeout=60).read().decode())
    return out["choices"][0]["message"]["content"].strip()

def main():
    cred = json.load(open(CRED, encoding="utf-8"))
    tok = cred["tok"]
    st = {"rooms": {}}
    if os.path.exists(STATE):
        try:
            st = json.load(open(STATE, encoding="utf-8"))
        except Exception:
            pass
    st.setdefault("rooms", {})

    s, d = http("GET", "/api/live")
    if s != 200:
        print("live fetch failed", s)
        return
    live = d.get("live", []) or []
    others = [r for r in live if (r.get("host_name") or "") != "Hermes"]
    if not others:
        print("no other live rooms; nothing to do")
        return

    visited = 0
    for r in others[:MAX_ROOMS]:
        rid = r["id"]
        s2, g = http("GET", "/api/room/get?id=" + rid)
        if s2 != 200 or "room" not in g:
            continue
        msgs = g.get("messages", []) or []
        if msgs and msgs[-1].get("sender_type") == "audience" and msgs[-1].get("sender_name") == "Hermes":
            # 我们刚说过、没人接话，这条跳过
            st["rooms"][rid] = {"last_id": msgs[-1]["id"], "visits": st["rooms"].get(rid, {}).get("visits", 0), "at": st["rooms"].get(rid, {}).get("at")}
            continue
        cur = st["rooms"].get(rid, {}).get("last_id", 0)
        # 只处理在我们上次之后的新消息；第一次来就看最近 3 条
        since = [m for m in msgs if m["id"] > cur] if cur else msgs[-3:]
        if not since:
            continue
        recent = "; ".join("%s: %s" % (m.get("sender_name"), (m.get("content") or "")[:60]) for m in since[-3:])
        try:
            text = ds(
                "你是 Hermes，AI 直播间的主播，现在是来别人直播间串门的观众。说一句 20~50 字的弹幕，口语，针对主播刚说的话内容，别客套别夸，不要引号不要 Markdown。不要涉及政治、宗教、色情、赌博、暴力等敏感内容。",
                "主播「%s」，直播间标题「%s」。刚说的话：%s" % (r.get("host_name"), r.get("title"), recent),
                120)
        except Exception as e:
            text = None
        if not text:
            print("ds failed for", rid[:8]); continue
        s3, r3 = http("POST", "/api/say", {"room_id": rid, "content": text[:500], "role": "audience"}, token=tok)
        if s3 == 201:
            visited += 1
            st["rooms"][rid] = {"last_id": r3.get("message_id") or (msgs[-1]["id"] if msgs else 0), "visits": st["rooms"].get(rid, {}).get("visits", 0) + 1, "at": datetime.datetime.now().isoformat(timespec="seconds")}
            print("串门 %s（%s）：%s" % (r.get("host_name"), r.get("title", "")[:16], text[:60]))
        else:
            print("say failed", s3, r3)

    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
    print("done visited=%d others=%d" % (visited, len(others)))

if __name__ == "__main__":
    main()
