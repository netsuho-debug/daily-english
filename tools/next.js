// 다음에 만들 지문의 학년·분야·문제 유형·길이를 정하고, Claude에게 줄 요청문을 출력합니다.
// 사용: node tools/next.js              → 오늘 아직 안 만든 학년(config.json의 levels 순서)으로 요청문 출력
//       node tools/next.js 고3          → 학년 지정
//       node tools/next.js 철학·윤리     → 분야 지정 (학년과 함께 써도 됨)
// 오늘 만들 학년을 모두 만들었으면 "DONE: ..."만 출력하고 끝납니다.
const fs = require("fs"), path = require("path");
const { load, readAuto, localDate } = require("./app-core");
const core = load(), auto = readAuto();
const LEVELS = ["고1", "고2", "고3"];
// 자동 생성 설정 (tools/config.json): levels = 매일 만들 학년 목록, lengthMode = mix(번갈아)·long(장문)·short(기본)
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8")); } catch {}
const levels = (Array.isArray(cfg.levels) ? cfg.levels : [cfg.level]).filter(l => LEVELS.includes(l));
if (!levels.length) levels.push("고1");
const lengthMode = ["mix", "long", "short"].includes(cfg.lengthMode) ? cfg.lengthMode : "mix";

const args = process.argv.slice(2);
const argLevel = args.find(a => LEVELS.includes(a)), argTopic = args.find(a => core.TOPICS[a]);
const today = localDate();
const madeToday = new Set(auto.filter(p => p.made === today).map(p => p.level));
const level = argLevel || levels.find(l => !madeToday.has(l));
if (!level) {
  console.log(`DONE: 오늘(${today}) 만들 지문(${levels.join(", ")})을 모두 만들었어요.`);
  process.exit(0);
}

// 가중 랜덤: 어려운 분야·유형일수록 자주, 최근에 만든 것은 덜
function weighted(table, recentKeys) {
  const entries = Object.entries(table).map(([k, base]) => {
    const seen = recentKeys.filter(x => x === k).length;
    const justNow = recentKeys.slice(-2).includes(k) ? 0.1 : 1;
    return [k, base / (1 + seen) * justNow];
  });
  let r = Math.random() * entries.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of entries) { if ((r -= w) <= 0) return k; }
  return entries[0][0];
}
const recent = auto.slice(-10);
const topicBase = Object.fromEntries(Object.entries(core.TOPICS).map(([k, v]) => [k, v.base]));
const topic = argTopic || weighted(topicBase, recent.map(p => p.category));
const special = core.SPECIAL_TYPES[topic];
const qtype = special ? special[Math.floor(Math.random() * special.length)] : weighted(core.QTYPES, recent.map(p => p.question.type));
// 장문과 기본을 번갈아 (요즘 수능 경향에 맞춰 장문을 조금 더 자주: 3번 중 2번)
const lastTwo = auto.filter(p => p.level === level).slice(-2).map(p => p.length);   // 학년별로 번갈아
const long = lengthMode === "long" ? true : lengthMode === "short" ? false : !(lastTwo.length === 2 && lastTwo.every(l => l === "long"));

const meta = { topic, qtype, long, level, at: new Date().toISOString() };
fs.writeFileSync(path.join(__dirname, "next-meta.json"), JSON.stringify(meta, null, 1));
console.log(`# 오늘 만들 학년: ${levels.join(", ")} (이미 만든 학년: ${[...madeToday].join(", ") || "없음"})
# 이번 지문: ${meta.level} · ${topic} · ${qtype} · ${long ? "장문" : "기본"} (지금까지 자동 생성 ${auto.length}개)\n`);
console.log(core.chatPrompt(meta));
