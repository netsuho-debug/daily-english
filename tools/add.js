// Claude가 만든 지문(JSON)을 앱 규칙으로 검사하고, 통과하면 ai-passages.js에 추가합니다.
// 사용: node tools/add.js tools/out.json
//  - 통과: "ADDED ..." 출력, exit 0
//  - 실패: "FIX: ..." 로 고칠 점 출력, exit 1 (고쳐서 다시 실행)
const fs = require("fs"), path = require("path");
const { load, readAuto, writeAuto, localDate } = require("./app-core");
const core = load();

const file = process.argv[2] || path.join(__dirname, "out.json");
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, "next-meta.json"), "utf8"));
let p;
try { p = core.extractJson(fs.readFileSync(file, "utf8")); }
catch (e) { console.log("FIX: " + e.message); process.exit(1); }

const errs = [...core.checkPassage(p, meta.qtype)];
if (p.question?.type && p.question.type !== meta.qtype) errs.push(`question.type은 "${meta.qtype}"이어야 해요.`);
const auto = readAuto();
const titles = new Set([...core.BANK, ...auto].map(b => b.title));
if (titles.has(p.title)) errs.push(`제목 "${p.title}"은 이미 있는 지문이에요. 다른 소재로 새로 쓰세요.`);
if (errs.length) { console.log("FIX: " + errs.join("\nFIX: ")); process.exit(1); }

core.fillDefaults(p);
p.level = meta.level; p.category = meta.topic; p.question.type = meta.qtype;
const avg = core.avgLen(p);
p.length = avg >= 20 ? "long" : "short";
if (!p.question.given) delete p.question.given;
for (const v of p.vocab) if (!v.adv) { delete v.adv; delete v.form; }
p.auto = true; p.made = localDate();

// 장문 요청인데 짧게 썼으면 알려 줌 (추가는 함)
const warn = meta.long && p.length !== "long" ? ` (주의: 장문으로 요청했지만 문장당 평균 ${avg.toFixed(0)}단어라 '기본'으로 분류)` : "";
writeAuto([...auto, p]);
fs.unlinkSync(path.join(__dirname, "next-meta.json"));
console.log(`ADDED #${auto.length + 1}: ${p.title} · ${p.category} · ${p.question.type} · ${p.length}${warn}`);
