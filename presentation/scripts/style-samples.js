// 三種設計方向的樣張（封面／溶氧日夜循環／天氣敏感度），各 3 頁。
// 數字全部讀自 assets/*.json（由 sensitivity.ts、do-cycle.ts 計算），不手寫。
const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..");
const A = (p) => path.join(ROOT, "assets", p);
const OUT = process.argv[2] || path.join(ROOT, "style-samples", "samples.pptx");

const sens = JSON.parse(fs.readFileSync(A("sensitivity.json"), "utf8"));
const doc = JSON.parse(fs.readFileSync(A("do-cycle.json"), "utf8"));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const MIX_NAME = ["晴天多", "預設", "陰雨多"];
const mixes = sens.mixes.map((m, i) => ({
  name: MIX_NAME[i],
  ratio: `${m.mix.sunny}/${m.mix.cloudy}/${m.mix.rainy}`,
  vsB: Math.round(mean(m.runs.map((r) => -r.diffVsB)) * 100),
  vsA: Math.round(mean(m.runs.map((r) => r.saveVsA)) * 100),
  riskC: Math.max(...m.runs.map((r) => r.riskC)),
}));
const runs = sens.mixes.length * sens.seeds.length;
const maxRiskC = Math.max(...mixes.map((m) => m.riskC));
const fmtPct = (v) => (v >= 0 ? `省 ${v}%` : `多花 ${-v}%`);

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "智慧低碳養殖：三種設計方向樣張";

const HEAD = "Microsoft JhengHei";
const W = 13.333;
const H = 7.5;
const tb = (o) => ({ isTextBox: true, margin: 0, fontFace: HEAD, ...o });

function label(slide, text, color) {
  // 樣張辨識用的小標，正式版不會出現
  slide.addText(text, tb({ x: W - 3.6, y: 0.25, w: 3.2, h: 0.35, fontSize: 14, color, align: "right" }));
}

function sensChart(slide, o) {
  // 用形狀畫的橫條圖：零線、正值往右、負值往左，數值標在條尾。比例由資料決定。
  const labelW = 2.75, gap = 0.2, valW = 1.55;
  const vals = mixes.map((m) => m.vsB);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  const plotX = o.x + labelW + gap;
  const plotW = o.w - labelW - gap - valW;
  const scale = plotW / (hi - lo);
  const zeroX = plotX + -lo * scale;
  const rowH = o.h / mixes.length, barH = Math.min(0.62, rowH * 0.58);
  mixes.forEach((m, i) => {
    const cy = o.y + rowH * i + rowH / 2;
    slide.addText([
      { text: m.name, options: { bold: true, color: o.ink } },
      { text: `  ${m.ratio}`, options: { color: o.muted } },
    ], tb({ x: o.x, y: cy - 0.3, w: labelW, h: 0.6, fontSize: 22, valign: "middle", objectName: `bar-label-${i}` }));
    const len = Math.abs(m.vsB) * scale;
    const neg = m.vsB < 0;
    const bx = neg ? zeroX - len : zeroX;
    slide.addShape(pres.shapes.RECTANGLE, { x: bx, y: cy - barH / 2, w: len, h: barH, fill: { color: neg ? o.neg : o.pos }, line: { type: "none" }, objectName: `bar-${i}` });
    const txt = neg ? `多花 ${-m.vsB}%` : `省 ${m.vsB}%`;
    const tx = neg ? zeroX + 0.12 : bx + len + 0.12; // 負值的標籤也放在零線右側，避免擠到類別名稱
    slide.addText(txt, tb({ x: tx, y: cy - 0.3, w: valW, h: 0.6, fontSize: 24, bold: true, color: neg ? o.negText : o.ink, align: "left", valign: "middle", objectName: `bar-value-${i}` }));
  });
  slide.addShape(pres.shapes.LINE, { x: zeroX, y: o.y + 0.05, w: 0, h: o.h - 0.1, line: { color: o.muted, width: 1.25 }, objectName: "bar-zero" });
}

// ───────────────────────── 方向 1：紀實攝影風 ─────────────────────────
{
  const INK = "0B2A3C", TEAL = "0F7C74", AMBER = "C9771A", MUTED = "5B6B75";

  // 封面：滿版空拍 + 左下遮罩 + 大標
  let s = pres.addSlide();
  s.addImage({ path: A("photos/qigu-aerial-dusk.jpg"), x: 0, y: 0, w: W, h: H, sizing: { type: "cover", w: W, h: H } });
  s.addImage({ path: A("v2/shade-cover.png"), x: 0, y: 0, w: W, h: H });
  s.addText("智慧低碳養殖", tb({ x: 0.8, y: 4.05, w: 9, h: 1.1, fontSize: 66, bold: true, color: "FFFFFF" }));
  s.addText("用水質預測與時間電價，決定水車什麼時候該開", tb({ x: 0.8, y: 5.2, w: 11, h: 0.6, fontSize: 26, color: "E6EEF0" }));
  s.addText("海洋永續發展科技概論 期末報告　〔組員姓名〕", tb({ x: 0.8, y: 6.35, w: 11, h: 0.45, fontSize: 18, color: "C7D3D8" }));
  label(s, "方向 1｜紀實攝影風", "FFFFFF");

  // 內容頁：白底、圖表佔 75%
  s = pres.addSlide();
  s.background = { color: "FFFFFF" };
  s.addText("白天水裡的氧已經夠了，水車還在尖峰時段轉", tb({ x: 0.8, y: 0.55, w: 11.8, h: 0.8, fontSize: 40, bold: true, color: INK }));
  s.addImage({ path: A("v2/do-photo.png"), x: 0.8, y: 1.65, w: 11.7, h: 11.7 * (5.0 / 11.6) });
  s.addText(`不開水車、晴天的模擬：最低 ${doc.min.value.toFixed(1)}、最高 ${doc.max.value.toFixed(1)} mg/L`, tb({ x: 0.8, y: 6.75, w: 11.7, h: 0.4, fontSize: 18, color: MUTED }));
  label(s, "方向 1｜紀實攝影風", MUTED);

  // 數據頁：左側照片 + 右側長條圖
  s = pres.addSlide();
  s.background = { color: "FFFFFF" };
  s.addImage({ path: A("photos/aerator-splash.jpg"), x: 0, y: 0, w: 4.6, h: H, sizing: { type: "cover", w: 4.6, h: H } });
  s.addText("天氣越差省越少，但從不缺氧", tb({ x: 5.3, y: 0.75, w: 7.4, h: 1.4, fontSize: 40, bold: true, color: INK, valign: "top" }));
  s.addText("智慧排程比定時排程", tb({ x: 5.3, y: 2.3, w: 7.4, h: 0.45, fontSize: 22, color: MUTED }));
  sensChart(s, { x: 5.3, y: 2.85, w: 7.4, h: 2.8, pos: TEAL, neg: AMBER, negText: AMBER, ink: INK, muted: MUTED });
  s.addText([
    { text: `${maxRiskC} 分鐘`, options: { fontFace: "Bahnschrift", fontSize: 40, bold: true, color: TEAL } },
    { text: `  缺氧風險，${runs} 次月模擬都一樣`, options: { fontSize: 22, color: INK } },
  ], tb({ x: 5.3, y: 5.95, w: 7.6, h: 0.8, valign: "middle" }));
  label(s, "方向 1｜紀實攝影風", MUTED);
}

// ───────────────────────── 方向 2：極簡科技風 ─────────────────────────
{
  const INK = "101418", TEAL = "00A39A", GRAY = "7A838A", NUM = "Segoe UI Light";

  let s = pres.addSlide();
  s.background = { color: "FFFFFF" };
  s.addImage({ path: A("v2/line-minimal.png"), x: 0, y: 4.2, w: W, h: 3.0 });
  s.addText("智慧低碳養殖", tb({ x: 0.9, y: 1.35, w: 11, h: 1.3, fontSize: 72, bold: true, color: INK }));
  s.addText("讓水車在需要的時候才轉", tb({ x: 0.9, y: 2.75, w: 11, h: 0.7, fontSize: 32, color: GRAY }));
  s.addText("海洋永續發展科技概論 期末報告　〔組員姓名〕", tb({ x: 0.9, y: 3.6, w: 11, h: 0.45, fontSize: 18, color: GRAY }));
  label(s, "方向 2｜極簡科技風", GRAY);

  s = pres.addSlide();
  s.background = { color: "FFFFFF" };
  s.addText("溶氧最高的時候，電價也最貴", tb({ x: 0.9, y: 0.6, w: 11.5, h: 0.8, fontSize: 40, bold: true, color: INK }));
  s.addImage({ path: A("v2/do-minimal.png"), x: 0.8, y: 1.7, w: 11.7, h: 11.7 * (5.0 / 11.6) });
  label(s, "方向 2｜極簡科技風", GRAY);

  s = pres.addSlide();
  s.background = { color: "FFFFFF" };
  s.addText("比定時排程", tb({ x: 0.9, y: 0.6, w: 11.5, h: 0.8, fontSize: 40, bold: true, color: INK }));
  mixes.forEach((m, i) => {
    const x = 0.9 + i * 4.0;
    const neg = m.vsB < 0;
    s.addText(`${Math.abs(m.vsB)}%`, tb({ x, y: 1.9, w: 3.8, h: 1.9, fontFace: NUM, fontSize: 104, color: neg ? "B26A00" : TEAL }));
    s.addText(neg ? "電費多花" : "電費省下", tb({ x, y: 3.85, w: 3.8, h: 0.5, fontSize: 24, bold: true, color: INK }));
    s.addText(`${m.name}　${m.ratio}`, tb({ x, y: 4.4, w: 3.8, h: 0.45, fontSize: 20, color: GRAY }));
  });
  s.addText([
    { text: `${maxRiskC} 分鐘`, options: { fontFace: NUM, fontSize: 40, color: INK } },
    { text: `　三種天氣的缺氧風險`, options: { fontSize: 24, color: INK } },
  ], tb({ x: 0.9, y: 5.75, w: 11.5, h: 0.8, valign: "middle" }));
  label(s, "方向 2｜極簡科技風", GRAY);
}

// ───────────────────────── 方向 3：深海漸層風 ─────────────────────────
{
  const TXT = "E8F4F4", AQUA = "4FE3D0", AMBER = "F5B544", MUTED = "9CC3C8";

  let s = pres.addSlide();
  s.background = { path: A("v2/bg-deep.png") };
  s.addImage({ path: A("v2/line-deep.png"), x: 0, y: 4.0, w: W, h: 3.0 });
  s.addText("智慧低碳養殖", tb({ x: 0.9, y: 1.3, w: 11, h: 1.3, fontSize: 72, bold: true, color: "FFFFFF" }));
  s.addText("結合水質預測與動態電價的增氧最佳化", tb({ x: 0.9, y: 2.7, w: 11, h: 0.7, fontSize: 30, color: AQUA }));
  s.addText("海洋永續發展科技概論 期末報告　〔組員姓名〕", tb({ x: 0.9, y: 3.55, w: 11, h: 0.45, fontSize: 18, color: MUTED }));
  label(s, "方向 3｜深海漸層風", MUTED);

  s = pres.addSlide();
  s.background = { path: A("v2/bg-deep.png") };
  s.addText("白天開水車，是花尖峰電價打進用不到的氧", tb({ x: 0.9, y: 0.6, w: 11.8, h: 0.8, fontSize: 40, bold: true, color: "FFFFFF" }));
  s.addImage({ path: A("v2/do-deep.png"), x: 0.8, y: 1.7, w: 11.7, h: 11.7 * (5.0 / 11.6) });
  label(s, "方向 3｜深海漸層風", MUTED);

  s = pres.addSlide();
  s.background = { path: A("v2/bg-deep.png") };
  s.addText("省多少看天氣，安全不看天氣", tb({ x: 0.9, y: 0.6, w: 11.8, h: 0.8, fontSize: 40, bold: true, color: "FFFFFF" }));
  s.addText("智慧排程比定時排程", tb({ x: 0.9, y: 1.65, w: 7, h: 0.45, fontSize: 22, color: MUTED }));
  sensChart(s, { x: 0.9, y: 2.3, w: 7.5, h: 3.4, pos: AQUA, neg: AMBER, negText: AMBER, ink: TXT, muted: MUTED });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.9, y: 2.2, w: 3.6, h: 3.5, rectRadius: 0.15, fill: { color: "FFFFFF", transparency: 92 }, line: { color: AQUA, width: 1.25, transparency: 40 } });
  s.addText(String(maxRiskC), tb({ x: 8.9, y: 2.45, w: 3.6, h: 1.9, fontFace: "Bahnschrift", fontSize: 120, color: AQUA, align: "center" }));
  s.addText("分鐘缺氧風險", tb({ x: 8.9, y: 4.35, w: 3.6, h: 0.5, fontSize: 24, bold: true, color: TXT, align: "center" }));
  s.addText(`${runs} 次月模擬`, tb({ x: 8.9, y: 4.9, w: 3.6, h: 0.45, fontSize: 18, color: MUTED, align: "center" }));
  label(s, "方向 3｜深海漸層風", MUTED);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
pres.writeFile({ fileName: OUT }).then((f) => console.log("wrote", f));
