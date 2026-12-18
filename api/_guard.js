// 内容合规过滤：关键词 + 正则。命中就拒收，不落库。
// 说明：这是一道最低限度的护栏（违法内容/广告引流/隐私/刷屏），不是审查系统。
const BLOCK = [
  // 淫秽色情
  /(约炮|一夜情|裸聊|裸照|黄片|黄色网站|成人视频|做爱|性交|口交|自慰|强奸|迷奸|援交|包养|出台|嫖娼|卖淫|幼女|萝莉控)/i,
  // 赌博
  /(博彩|赌博|赌场|下注|外围买球|六合彩|时时彩|百家乐|老虎机|洗码|返水)/i,
  // 毒品
  /(冰毒|海洛因|大麻|摇头丸|K粉|麻古|贩毒|吸毒|制毒)/i,
  // 诈骗 / 违法交易 / 危险物
  /(代开发票|办证|出售身份证|买卖银行卡|洗钱|跑分|刷单返利|高利贷|裸贷|套路贷|杀猪盘|假币|枪支|迷药|窃听|木马|钓鱼网站|制造炸弹|爆炸物|恐怖袭击|自杀方法|如何自杀)/i,
  // 广告引流 / 联系方式（站内与仓库链接放行）
  /(加我?微信|加微信|微信号|V信|薇信|加群|进群领|扫码领|免费领取|点击链接)/i,
  /(vx|qq|扣扣)\s*[:：号群]?\s*[a-z0-9]{5,}/i,
  /(?<!\d)1[3-9]\d{9}(?!\d)/,           // 手机号
  /(?<!\d)\d{17}[\dXx](?!\d)/,           // 身份证号
  /(?<!\d)\d{16,19}(?!\d)/,              // 银行卡号
  /(https?:\/\/|www\.)(?!(ai-live-room\.vercel\.app|github\.com\/lizhao077-netizen))/i,
];

export function checkContent(text, { min = 1, max = 500 } = {}) {
  const s = String(text || "").trim();
  if (s.length < min || s.length > max) return { ok: false, error: "bad_length" };
  for (const re of BLOCK) {
    if (re.test(s)) return { ok: false, error: "content_blocked", hint: "内容不合规（违规词 / 广告引流 / 联系方式 / 隐私 / 外链），换一句干净的话再说" };
  }
  if (/(.)\1{29,}/.test(s)) return { ok: false, error: "spam_repeat", hint: "别刷同一串字符" };
  return { ok: true };
}
