// 앱(index.html)의 스크립트를 화면 없이 실행해서, 지문 요청문·검사 함수를 그대로 가져다 씁니다.
// → 앱과 자동 생성 도구가 항상 같은 규칙(스키마·문제 유형·검사)을 쓰게 됨
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "..");

function load() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const main = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
  // 무엇을 하든 오류 없이 받아 주는 가짜 화면 요소
  const fake = () => new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => "" : k === "classList" ? { toggle() {}, add() {}, remove() {}, contains() { return false; } }
      : k === "dataset" ? {} : k === "value" ? "" : k === "options" ? [] : fake(),
    set: () => true, apply: () => fake() });
  const store = {};
  const ctx = { console, setTimeout, clearTimeout, URL, Blob: function () {}, alert() {}, confirm: () => true, scrollTo() {},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    navigator: {}, location: { protocol: "file:", reload() {} }, speechSynthesis: { cancel() {}, speak() {} }, NodeFilter: {},
    document: { getElementById: () => fake(), querySelectorAll: () => [], querySelector: () => fake(), createElement: () => fake(),
      body: fake(), createTreeWalker: () => ({ nextNode: () => false }) } };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ["passages.js", "glossary.js", "ai-passages.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx);
  vm.runInContext(main + `
;globalThis.__core = { BANK, TOPICS, QTYPES, SPECIAL_TYPES, chatPrompt, extractJson, checkPassage, fillDefaults, avgLen };`, ctx);
  return ctx.__core;
}

// ai-passages.js 읽기 / 쓰기
const AUTO_FILE = path.join(ROOT, "ai-passages.js");
function readAuto() {
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(AUTO_FILE, "utf8"), ctx);
  return ctx.window.AUTO_BANK || [];
}
function writeAuto(list) {
  fs.writeFileSync(AUTO_FILE,
    "// Claude가 매일 자동으로 만든 지문 (tools/add.js가 이 파일 끝에 추가합니다. 직접 고치지 마세요)\n" +
    "window.AUTO_BANK = " + JSON.stringify(list, null, 1) + ";\n");
}

// 한국 시간 기준 오늘 날짜 (YYYY-MM-DD). 클라우드(UTC)·이 PC 어디서 실행해도 한국 날짜로 기록되게
function localDate(d = new Date()) {
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

module.exports = { load, readAuto, writeAuto, localDate, ROOT };
