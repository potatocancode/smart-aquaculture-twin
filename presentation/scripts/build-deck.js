/**
 * 產生期末報告投影片：presentation/智慧低碳養殖_期末報告.pptx
 * 數字全部讀自 ../assets/*.json（由 npm run data 產生），不在這裡手寫。
 * 執行：npm run deck
 */
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const A = (f) => path.join(ROOT, 'assets', f);
const J = (f) => JSON.parse(fs.readFileSync(A(f), 'utf8'));
const OUT = path.join(ROOT, '智慧低碳養殖_期末報告.pptx');

const sens = J('sensitivity.json');
const cyc = J('do-cycle.json');
const prm = J('params.json');
const scn = J('scenarios.json');

// ---------- 色彩（取自網站 src/ui/theme.ts 與 styles.css） ----------
const K = {
  bg: '081719', panel: '0F2427', shoal: '173236', edge: '1D3A3E',
  text: 'E9F5F1', muted: '9DBDB5', faint: '6F8F88',
  teal: '5FF0C2', amber: 'E0A84A', red: 'FF5A6E', violet: 'A9A2FF', blue: '50A0FF',
};
const FONT = 'Microsoft JhengHei';
const TBD = '〔待查證〕';

// ---------- 小工具 ----------
const pct = (x) => Math.round(x * 100);
const fmt = (x) => Math.round(x).toLocaleString('en-US');
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
/** 依圖片原始比例放入 (x,y) 起、寬 w 或高 h 的位置 */
function img(s, file, x, y, { w, h, name, ...rest } = {}) {
  const sz = pngSize(A(file));
  const r = sz.h / sz.w;
  if (w && !h) h = w * r;
  else if (h && !w) w = h / r;
  s.addImage({ path: A(file), x, y, w, h, objectName: name ?? file, altText: rest.alt ?? file, ...rest });
  return { w, h };
}
function txt(s, text, o) {
  s.addText(text, { fontFace: FONT, color: K.text, margin: 0, isTextBox: true, valign: 'top', ...o });
}
function panel(s, x, y, w, h, o = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.12, fill: { color: o.fill ?? K.panel, ...(o.transparency ? { transparency: o.transparency } : {}) },
    line: o.line ?? { color: o.fill ?? K.panel, width: 0 }, objectName: o.name ?? 'panel',
  });
}
function dot(s, x, y, d, color, label, fontSize = 22) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { color, width: 0 }, objectName: 'dot' });
  if (label) txt(s, label, { x, y, w: d, h: d, align: 'center', valign: 'middle', fontSize, bold: true, color: K.bg });
}
function arrow(s, x1, y1, x2, y2, color = K.muted, width = 3) {
  const flipH = x2 < x1, flipV = y2 < y1;
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH, flipV,
    line: { color, width, endArrowType: 'triangle' }, objectName: 'arrow',
  });
}
function notes(s, dept, sec, body) {
  const t = sec ? `${sec} 秒` : 'Q&A 時使用';
  s.addNotes(`【主講】${dept}\n【預估時間】${t}\n\n${body}`);
}

// ---------- 簡報與版面 ----------
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 × 7.5 in
pres.title = '智慧低碳養殖：結合水質預測與動態電價之增氧最佳化控制系統';
pres.subject = '海洋永續發展科技概論 期末報告';
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

const slideNumber = { x: 12.13, y: 6.98, w: 0.8, h: 0.32, fontFace: FONT, fontSize: 14, color: K.muted, align: 'right' };
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: K.bg },
  objects: [{ placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.38, w: 12.1, h: 0.9, fontFace: FONT, fontSize: 40, bold: true, color: K.text, valign: 'middle', align: 'left', margin: 0 }, text: '' } }],
  slideNumber,
});
pres.defineSlideMaster({
  title: 'SECTION',
  background: { color: K.bg },
  objects: [{ placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.7, w: 7.6, h: 1.4, fontFace: FONT, fontSize: 66, bold: true, color: K.teal, valign: 'middle', align: 'left', margin: 0 }, text: '' } }],
  slideNumber,
});
pres.defineSlideMaster({ title: 'COVER', background: { color: K.bg }, objects: [] });

const L = 0.6, W = 12.133; // 左邊界、內容寬
const TOP = 1.55;

// =====================================================================
pres.addSection({ title: '開場與痛點' });
// 1 封面 -----------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'COVER', sectionTitle: '開場與痛點' });
  s.addImage({ path: A('sim-sunny-1400.png'), x: 0, y: 0, w: 13.333, h: 7.5, objectName: 'cover-bg', altText: '數位孿生養殖池網站截圖' });
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: K.bg, transparency: 12 }, line: { color: K.bg, width: 0 }, objectName: 'cover-mask' });
  txt(s, '海洋永續發展科技概論｜期末報告', { x: L, y: 1.45, w: 10, h: 0.5, fontSize: 22, color: K.teal, bold: true });
  txt(s, '智慧低碳養殖', { x: L, y: 2.05, w: 11, h: 1.25, fontSize: 66, bold: true });
  txt(s, '結合水質預測與動態電價之增氧最佳化控制系統', { x: L, y: 3.35, w: 12, h: 0.7, fontSize: 30 });
  const members = [['海洋工程學系', K.teal], ['機械工程學系', K.amber], ['資訊工程學系', K.violet]];
  members.forEach(([d, c], i) => {
    const x = L + i * 3.9;
    dot(s, x, 5.05, 0.22, c);
    txt(s, [{ text: d, options: { bold: true, breakLine: true } }, { text: '〔組員姓名〕', options: { color: K.muted } }], { x: x + 0.36, y: 4.92, w: 3.4, h: 0.9, fontSize: 22, paraSpaceAfter: 2 });
  });
  notes(s, '海洋工程學系', 30,
    '各位老師、同學好，我們是〔組別〕。今天報告的題目是「智慧低碳養殖：結合水質預測與動態電價之增氧最佳化控制系統」。' +
    '我們組由海洋工程、機械工程和資訊工程三個系的同學組成，等一下會依各自的專業輪流上台。' +
    '簡單說，我們想回答一個問題：養殖池的水車，能不能在不讓蝦子缺氧的前提下，少開一點、而且開在電價便宜的時段？');
}

// 2 痛點 -----------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '開場與痛點' });
  s.addText('養殖戶的兩難', { placeholder: 'title' });
  panel(s, L, TOP, 5.6, 3.55);
  txt(s, '30–50%', { x: L + 0.45, y: TOP + 0.35, w: 4.8, h: 1.5, fontSize: 88, bold: true, color: K.amber });
  txt(s, '電費佔養殖成本，\n其中大部分是水車用電', { x: L + 0.45, y: TOP + 1.85, w: 4.9, h: 1.0, fontSize: 24, lineSpacingMultiple: 1.1 });
  txt(s, `${TBD.replace('〕', '：來源〕')}`, { x: L + 0.45, y: TOP + 2.95, w: 4.9, h: 0.4, fontSize: 18, color: K.red });
  const cards = [
    ['24 小時全開', K.amber, '怕夜裡缺氧，乾脆不關'],
    ['固定定時', K.violet, '照表開關，不看天氣也不看電價'],
  ];
  cards.forEach(([h, c, d], i) => {
    const y = TOP + i * 1.85;
    panel(s, 6.65, y, 6.08, 1.7);
    dot(s, 6.95, y + 0.36, 0.26, c);
    txt(s, h, { x: 7.38, y: y + 0.24, w: 5.1, h: 0.55, fontSize: 28, bold: true, color: c });
    txt(s, d, { x: 7.38, y: y + 0.88, w: 5.1, h: 0.5, fontSize: 22, color: K.text });
  });
  txt(s, [
    { text: '開太多', options: { color: K.amber, bold: true } }, { text: '浪費錢和碳排，' },
    { text: '開太少', options: { color: K.red, bold: true } }, { text: '一夜就可能倒池。' },
  ], { x: L, y: 5.55, w: W, h: 0.9, fontSize: 34, bold: true, valign: 'middle' });
  notes(s, '海洋工程學系', 50,
    `先講養殖戶面對的問題。電費是養殖成本中很大的一塊，常見說法是佔三到五成，而且大部分是增氧水車的用電；這個數字我們還在查證來源。` +
    '為什麼要開這麼多水車？因為溶氧一旦不夠，一個晚上蝦子就可能大量死亡。所以多數養殖戶選最保險的做法：二十四小時全開，或照固定時間開關。' +
    '問題是，開太多浪費錢和碳排，開太少一夜就可能倒池，養殖戶只能憑經驗在兩者之間取捨。');
}

// 3 DO 日夜循環 ----------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '開場與痛點' });
  s.addText('溶氧的日夜循環', { placeholder: 'title' });
  img(s, 'do-cycle.png', L - 0.1, TOP - 0.05, { w: 8.35, name: 'do-cycle', alt: '晴天不開水車的 24 小時溶氧曲線' });
  const x = 8.95, w = 3.78;
  txt(s, '晴天、不開水車', { x, y: TOP + 0.1, w, h: 0.5, fontSize: 22, color: K.muted });
  txt(s, [{ text: `${cyc.min.value.toFixed(1)}`, options: { fontSize: 54, bold: true, color: K.red } }, { text: ' mg/L', options: { fontSize: 22, color: K.muted } }], { x, y: TOP + 0.75, w, h: 0.85 });
  txt(s, `黎明最低（${hhmm(cyc.min.minute)}）`, { x, y: TOP + 1.6, w, h: 0.4, fontSize: 20 });
  txt(s, [{ text: `${cyc.max.value.toFixed(1)}`, options: { fontSize: 54, bold: true, color: K.teal } }, { text: ' mg/L', options: { fontSize: 22, color: K.muted } }], { x, y: TOP + 2.2, w, h: 0.85 });
  txt(s, `下午最高（${hhmm(cyc.max.minute)}）`, { x, y: TOP + 3.05, w, h: 0.4, fontSize: 20 });
  txt(s, '白天 DO 已經很高時開水車是浪費，而且正好撞上尖峰電價。', { x: L, y: 6.35, w: W, h: 0.6, fontSize: 28, bold: true, color: K.teal, valign: 'middle' });
  notes(s, '海洋工程學系', 40,
    `這張圖是我們用模型算出來的：晴天、完全不開水車時，一天的溶氧變化。白天藻類行光合作用，溶氧一路上升，到 ${hhmm(cyc.max.minute)} 左右達 ${cyc.max.value.toFixed(1)} mg/L，已經超過飽和值；` +
    `日落後只剩呼吸耗氧，溶氧一路下降，清晨 ${hhmm(cyc.min.minute)} 最低只剩 ${cyc.min.value.toFixed(1)}，遠低於 ${cyc.threshold.toFixed(1)} 的安全閾值。` +
    '背景色是夏月時間電價：真正需要開水車的是夜間到清晨；白天 DO 已經很高時開水車不但浪費，還正好撞上下午四點開始的尖峰電價。');
}

// =====================================================================
pres.addSection({ title: '架構與分工' });
// 4 系統架構 -------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '架構與分工' });
  s.addText('系統架構：四層', { placeholder: 'title' });
  const layers = [
    ['感測', '溶氧、水溫\n用電量', K.amber],
    ['資料', '每分鐘量測\n天氣預報、電價', K.text],
    ['預測與最佳化', `預測 ${prm.control.horizonH} 小時 DO\n每 ${prm.control.replanMin} 分重排水車`, K.teal],
    ['儀表板與告警', '即時儀表、告警\nESG 月報', K.text],
  ];
  const bw = 2.72, gap = 0.415, y = 1.9, bh = 2.55;
  layers.forEach(([h, d, c], i) => {
    const x = L + i * (bw + gap);
    if (i === 0) {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: bw, h: bh, rectRadius: 0.12, fill: { color: K.panel }, line: { color: K.amber, width: 2, dashType: 'dash' }, objectName: 'layer-sensor' });
    } else panel(s, x, y, bw, bh, { fill: i === 2 ? K.shoal : K.panel });
    txt(s, `${i + 1}`, { x: x + 0.3, y: y + 0.25, w: 1, h: 0.45, fontSize: 22, bold: true, color: K.muted });
    txt(s, h, { x: x + 0.3, y: y + 0.75, w: bw - 0.4, h: 0.55, fontSize: 26, bold: true, color: c });
    txt(s, d, { x: x + 0.3, y: y + 1.45, w: bw - 0.4, h: 0.9, fontSize: 20, color: K.muted, lineSpacingMultiple: 1.15 });
    if (i < 3) arrow(s, x + bw + 0.07, y + bh / 2, x + bw + gap - 0.07, y + bh / 2, K.muted, 3);
  });
  // 感測層的說明：虛線框＝本專案用模擬取代
  s.addShape(pres.shapes.LINE, { x: L + bw / 2, y: y + bh, w: 0, h: 0.55, line: { color: K.amber, width: 2, dashType: 'dash' }, objectName: 'sensor-link' });
  panel(s, L, y + bh + 0.55, W, 1.45, { fill: '2A2418' });
  txt(s, '本專案以數位孿生模擬取代實體感測器', { x: L + 0.4, y: y + bh + 0.72, w: W - 0.8, h: 0.55, fontSize: 26, bold: true, color: K.amber });
  txt(s, '用物理模型產生池子的溶氧，讓後面三層可以完整運作與驗證', { x: L + 0.4, y: y + bh + 1.3, w: W - 0.8, h: 0.5, fontSize: 22, color: K.text });
  notes(s, '資訊工程學系', 60,
    `我們的系統分成四層。第一層是感測：量測溶氧、水溫和用電。第二層是資料：把每分鐘的量測和天氣預報、時間電價整合起來。` +
    `第三層是核心：用水質模型預測未來 ${prm.control.horizonH} 小時的溶氧，再用最佳化演算法排出既省錢又安全的水車計畫，每 ${prm.control.replanMin} 分鐘重算一次。第四層是儀表板和告警。` +
    '要特別說明：這學期我們沒有實體感測器，所以第一層用「數位孿生」取代，也就是用物理模型模擬池子的溶氧，讓後面三層可以完整運作並驗證。');
}

// 5 三系分工 -------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '架構與分工' });
  s.addText('三系分工', { placeholder: 'title' });
  const cols = [
    ['海', '海洋工程學系', K.teal, ['水質物理模型', 'ESG 減碳計算'], '第 6、11、12 頁'],
    ['機', '機械工程學系', K.amber, ['水車能耗與增氧效率', '硬體 fail-safe'], '第 7、9、13 頁'],
    ['資', '資訊工程學系', K.violet, ['MPC 最佳化', '模擬引擎與網頁'], '第 8、10、14 頁'],
  ];
  const cw = 3.85, gap = 0.29;
  cols.forEach(([ch, name, c, items, pages], i) => {
    const x = L + i * (cw + gap);
    panel(s, x, TOP, cw, 4.95);
    dot(s, x + 0.4, TOP + 0.4, 0.8, c, ch, 30);
    txt(s, name, { x: x + 0.4, y: TOP + 1.45, w: cw - 0.6, h: 0.6, fontSize: 28, bold: true, color: c });
    txt(s, items.map((t, k) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: k < items.length - 1 } })),
      { x: x + 0.4, y: TOP + 2.25, w: cw - 0.6, h: 1.4, fontSize: 24, paraSpaceAfter: 10 });
    txt(s, `主講 ${pages}`, { x: x + 0.4, y: TOP + 4.15, w: cw - 0.6, h: 0.45, fontSize: 20, color: K.muted });
  });
  notes(s, '三系各一位（每人約 20 秒）', 60,
    '這個專案剛好需要三個系的專業。【海工】我們負責水質物理模型：溶氧怎麼隨光合作用、呼吸和水溫變化，最後也負責 ESG 減碳計算。' +
    '【機械】我們負責水車：耗多少電、增氧效率怎麼換算成模型參數，以及斷網時的硬體保護設計。' +
    '【資工】我們負責最佳化演算法、模擬引擎，以及等一下 Demo 的網頁。接下來就依這個順序，由各系說明自己負責的部分。');
}

// =====================================================================
pres.addSection({ title: '物理模型' });
// 6 溶氧物理模型 ---------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '物理模型' });
  s.addText('溶氧物理模型', { placeholder: 'title' });
  panel(s, L, TOP, W, 1.65);
  img(s, 'eq-do.png', L + 1.0, TOP + 0.3, { h: 1.05, name: 'eq-do', alt: 'dDO/dt = P − R + (K_nat + n·K_aer)(DO_sat − DO)' });
  const terms = [
    ['P', '光合作用產氧', '看日照', K.amber],
    ['R', '呼吸耗氧', '蝦、底泥、微生物', K.red],
    ['K_nat', '水面自然復氧', '風與表面交換', K.muted],
    ['n·K_aer', '水車增氧', 'n 台同時運轉', K.teal],
  ];
  const tw = 2.85, tg = 0.24;
  terms.forEach(([sym, h, d, c], i) => {
    const x = L + i * (tw + tg);
    txt(s, sym, { x, y: 3.45, w: tw, h: 0.5, fontSize: 24, bold: true, color: c, fontFace: 'Cambria Math' });
    txt(s, h, { x, y: 3.95, w: tw, h: 0.5, fontSize: 24, bold: true });
    txt(s, d, { x, y: 4.45, w: tw, h: 0.45, fontSize: 20, color: K.muted });
  });
  panel(s, L, 5.2, W, 1.5, { fill: K.shoal });
  txt(s, [
    { text: '(DO_sat − DO) 決定補氧速度：', options: { bold: true, color: K.teal, breakLine: true } },
    { text: 'DO 越接近飽和，水車越打不進去；過飽和時這項變成負的，水車反而把氧氣打出水面（脫氣）。' },
  ], { x: L + 0.4, y: 5.38, w: W - 0.8, h: 1.2, fontSize: 22, lineSpacingMultiple: 1.1 });
  notes(s, '海洋工程學系', 70,
    '這是整個系統的核心方程式，描述溶氧每一分鐘怎麼變化。黃色的 P 是光合作用產氧，跟日照有關；紅色的 R 是蝦子、底泥和水中微生物的呼吸耗氧；' +
    '括號裡是補氧：K_nat 是水面自然復氧，n 乘 K_aer 是 n 台水車的增氧。關鍵在最後的 DO_sat 減 DO：補氧速度跟「離飽和還差多少」成正比。' +
    '所以 DO 越接近飽和，水車越打不進去；如果已經過飽和，這一項變成負的，水車反而把氧氣打出水面，也就是脫氣。這就是白天開水車特別浪費的原因。');
}

// 7 水車與能耗 -----------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '物理模型' });
  s.addText('水車規格與能耗', { placeholder: 'title' });
  const a = prm.aerator;
  const hp = a.kW / 0.7457;
  panel(s, L, TOP, 4.3, 5.15);
  const specs = [
    [`${a.count}`, '台／池'],
    [`${a.kW}`, `kW（約 ${hp.toFixed(0)} HP）／台`],
    [`${a.sae}`, 'kg O₂/kWh（SAE）'],
    [fmt(a.volume), `m³ 池水（${(a.areaM2 / 10000).toFixed(1)} 公頃 × ${a.depthM} m）`],
  ];
  specs.forEach(([v, u], i) => {
    const y = TOP + 0.3 + i * 1.18;
    txt(s, v, { x: L + 0.4, y, w: 3.6, h: 0.7, fontSize: 44, bold: true, color: K.teal });
    txt(s, u, { x: L + 0.4, y: y + 0.68, w: 3.7, h: 0.4, fontSize: 18, color: K.muted });
  });
  const x = 5.3;
  txt(s, '規格 → 增氧係數', { x, y: TOP, w: 7, h: 0.45, fontSize: 22, bold: true, color: K.muted });
  img(s, 'eq-kaer.png', x, TOP + 0.5, { h: 0.82, name: 'eq-kaer', alt: 'K_aer = P_kW × SAE × 1000 / (V × DO_sat(20°C, S=0))' });
  txt(s, [{ text: '每台 K_aer ＝ ', options: { color: K.muted } }, { text: a.kAer.toFixed(4), options: { bold: true, color: K.teal } }, { text: ' 1/h', options: { color: K.muted } }],
    { x, y: TOP + 1.4, w: 7.4, h: 0.5, fontSize: 24 });
  txt(s, '電費', { x, y: TOP + 2.15, w: 1.2, h: 0.6, fontSize: 24, bold: true, color: K.amber, valign: 'middle' });
  img(s, 'eq-cost.png', x + 1.2, TOP + 2.12, { h: 0.62, name: 'eq-cost', alt: '電費 = Σ n_t P_kW Δt c(t)' });
  txt(s, '碳排', { x, y: TOP + 2.95, w: 1.2, h: 0.6, fontSize: 24, bold: true, color: K.teal, valign: 'middle' });
  img(s, 'eq-co2.png', x + 1.2, TOP + 2.92, { h: 0.62, name: 'eq-co2', alt: '碳排 = Σ n_t P_kW Δt EF' });
  txt(s, [
    { text: `c(t)：夏月時間電價 ${prm.tariff.peak} / ${prm.tariff.semi} / ${prm.tariff.off} 元/kWh`, options: { breakLine: true } },
    { text: `EF：電力排碳係數 ${prm.carbonFactor} kgCO₂e/kWh`, options: { breakLine: true } },
    { text: `皆為佔位值${TBD}；功率、SAE 需核對銘牌${TBD}`, options: { color: K.red } },
  ], { x, y: TOP + 3.75, w: 7.43, h: 1.4, fontSize: 20, color: K.muted, paraSpaceAfter: 4 });
  notes(s, '機械工程學系', 50,
    `機械系負責把水車規格轉成模型參數。我們假設每池 ${a.count} 台、每台 ${a.kW} kW、約 ${hp.toFixed(0)} 匹馬力的葉輪式水車，標準曝氣效率 SAE 取 ${a.sae}，也就是每度電打進 ${a.sae} 公斤氧；這兩個值之後要用實際銘牌和型錄核對。` +
    `右邊第一條公式：功率乘 SAE 是每小時打進的氧量，除以 ${fmt(a.volume)} 立方公尺的池水和標準飽和溶氧，就得到每台約 ${a.kAer.toFixed(2)} 每小時的增氧係數。` +
    '下面兩條：用電量乘上時間電價就是電費，乘上排碳係數就是碳排。');
}

// =====================================================================
pres.addSection({ title: '最佳化與安全' });
// 8 MPC ------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '最佳化與安全' });
  s.addText('MPC 滾動最佳化', { placeholder: 'title' });
  const c = prm.control;
  txt(s, '目標：電費 ＋ λ × 碳排 最小', { x: L, y: TOP, w: 7, h: 0.5, fontSize: 24, bold: true, color: K.muted });
  img(s, 'eq-obj.png', L, TOP + 0.6, { h: 0.56, name: 'eq-obj', alt: '目標函數' });
  txt(s, '限制條件', { x: L, y: TOP + 1.85, w: 7, h: 0.5, fontSize: 24, bold: true, color: K.muted });
  const cons = [['eq-cons1.png', '預測 DO 不低於閾值＋裕度'], ['eq-cons2.png', '台數為整數'], ['eq-cons3.png', '避免馬達頻繁啟停']];
  cons.forEach(([f, label], i) => {
    const y = TOP + 2.45 + i * 0.95;
    img(s, f, L, y, { h: 0.52, name: f });
    txt(s, label, { x: L, y: y + 0.55, w: 6.5, h: 0.38, fontSize: 20, color: K.muted });
  });
  // 右側：預測 → 規劃 → 執行 → 量測 循環
  const cx = 8.33, cy = TOP + 0.05, bw = 1.85, bh = 1.0, gx = 0.7, gy = 1.25;
  const nodes = [['預測', cx, cy, K.teal], ['規劃', cx + bw + gx, cy, K.teal], ['執行', cx + bw + gx, cy + bh + gy, K.amber], ['量測', cx, cy + bh + gy, K.amber]];
  nodes.forEach(([t, x, y, col]) => {
    panel(s, x, y, bw, bh, { fill: K.shoal });
    txt(s, t, { x, y, w: bw, h: bh, fontSize: 28, bold: true, color: col, align: 'center', valign: 'middle' });
  });
  arrow(s, cx + bw + 0.1, cy + bh / 2, cx + bw + gx - 0.1, cy + bh / 2, K.muted);
  arrow(s, cx + bw + gx + bw / 2, cy + bh + 0.1, cx + bw + gx + bw / 2, cy + bh + gy - 0.1, K.muted);
  arrow(s, cx + bw + gx - 0.1, cy + bh + gy + bh / 2, cx + bw + 0.1, cy + bh + gy + bh / 2, K.muted);
  arrow(s, cx + bw / 2, cy + bh + gy - 0.1, cx + bw / 2, cy + bh + 0.1, K.muted);
  txt(s, `每 ${c.replanMin} 分重新規劃`, { x: cx + bw / 2 + 0.15, y: cy + bh, w: bw + gx - 0.3, h: gy, fontSize: 18, color: K.muted, align: 'center', valign: 'middle' });
  panel(s, cx, 5.35, bw * 2 + gx, 1.3);
  txt(s, [{ text: `${c.horizonH} 小時`, options: { bold: true, color: K.teal, fontSize: 36 } }, { text: '  預測視窗', options: { color: K.muted } }],
    { x: cx + 0.35, y: 5.45, w: 4.3, h: 0.6, fontSize: 22 });
  txt(s, '只執行第一步，再用量測值重來', { x: cx + 0.35, y: 6.07, w: 4.1, h: 0.45, fontSize: 20, color: K.text });
  notes(s, '資訊工程學系', 50,
    `資工系負責排程，我們用模型預測控制，也就是 MPC。目標是讓未來 ${c.horizonH} 小時的電費加上 λ 乘碳排最小，λ 目前設 ${c.lambda} 元每公斤，對應碳費。` +
    `限制條件有三個：預測的溶氧每分鐘都要高於 ${c.threshold.toFixed(1)} 加 ${c.margin} 的裕度；台數是 0 到 ${prm.aerator.count} 的整數；開機至少 ${c.minOn} 分鐘、關機至少 ${c.minOff} 分鐘，避免馬達頻繁啟停。` +
    `執行方式是右邊的循環：預測、規劃、只執行第一步，再用最新量測值重來，每 ${c.replanMin} 分鐘一次，所以天氣預報不準也能逐步修正。`);
}

// 9 三層安全 -------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '最佳化與安全' });
  s.addText('三層安全設計', { placeholder: 'title' });
  const c = prm.control;
  const thrOn = (c.threshold + c.forceOn).toFixed(1), thrOff = (c.threshold + c.release).toFixed(1);
  const rings = [
    [L, TOP, 7.3, 5.15, K.teal, 'MPC 預測', `預留 ${c.margin} mg/L 裕度`],
    [L + 0.55, TOP + 1.3, 6.2, 3.3, K.amber, '安全層', `實測 DO < ${thrOn} 立即全開，回到 ${thrOff} 才解除`],
    [L + 1.1, TOP + 2.6, 5.1, 1.45, K.red, '硬體 fail-safe', '斷網即全開'],
  ];
  rings.forEach(([x, y, w, h, col, t, d], i) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.18, fill: { color: i === 0 ? K.panel : i === 1 ? K.shoal : '2A1E24' }, line: { color: col, width: 2.5 }, objectName: `ring-${i}` });
    txt(s, [{ text: t, options: { bold: true, color: col, fontSize: 26, breakLine: true } }, { text: d, options: { fontSize: 20, color: K.text } }],
      { x: x + 0.35, y: y + 0.2, w: w - 0.6, h: 1.0, paraSpaceAfter: 2 });
  });
  txt(s, '省電永遠排在安全後面。', { x: 8.45, y: TOP + 0.6, w: 4.28, h: 2.0, fontSize: 36, bold: true, color: K.teal, valign: 'middle' });
  txt(s, '由外到內，越內層邏輯越簡單、越不依賴網路與演算法', { x: 8.45, y: TOP + 2.85, w: 4.28, h: 1.2, fontSize: 22, color: K.muted });
  notes(s, '機械工程學系', 40,
    `省電不能拿安全去換，所以我們設計了三層保護，由外到內。最外層是 MPC，本身就預留 ${c.margin} 的裕度；` +
    `第二層是安全層，它不看預測、只看量測：實測 DO 低於 ${thrOn} 就立刻全開，回到 ${thrOff} 才交還給 MPC；` +
    '最內層是硬體 fail-safe：控制器和水車之間一旦斷線，硬體直接把水車全開。越內層邏輯越簡單，越不依賴網路和演算法。一句話：省電永遠排在安全後面。');
}

// =====================================================================
pres.addSection({ title: 'Demo' });
// 10 Demo ---------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'SECTION', sectionTitle: 'Demo' });
  s.addText('現場 Demo', { placeholder: 'title' });
  const sc = [
    ['1', '晴天', '白天與尖峰時段關水車', K.teal],
    ['2', '豪雨', '預測修正與安全層介入', K.amber],
    ['3', '斷網', '硬體接管、強制全開', K.red],
  ];
  sc.forEach(([n, name, what, col], i) => {
    const y = 2.55 + i * 1.3;
    panel(s, L, y, 7.6, 1.1);
    dot(s, L + 0.3, y + 0.25, 0.6, col, n, 24);
    txt(s, name, { x: L + 1.15, y, w: 1.7, h: 1.1, fontSize: 30, bold: true, color: col, valign: 'middle' });
    txt(s, what, { x: L + 2.75, y, w: 4.7, h: 1.1, fontSize: 24, valign: 'middle' });
  });
  panel(s, 9.05, 1.55, 3.68, 3.68, { fill: 'FFFFFF' });
  img(s, 'qr-site.png', 9.2, 1.7, { w: 3.38, name: 'qr', alt: '網站 QR code' });
  txt(s, 'potatocancode.github.io/\nsmart-aquaculture-twin', { x: 8.75, y: 5.45, w: 4.0, h: 0.9, fontSize: 20, color: K.muted, align: 'center' });
  const su = scn.sunny.runs, cb = scn.cloudBurst, ou = scn.outage;
  notes(s, '資訊工程學系（操作網頁）', 240,
    `接下來切到網頁做現場 Demo，大約 4 分鐘。第一個晴天：請看下午 DO 過飽和時，智慧排程把水車全關，並避開 16 點開始的尖峰；一天電費 ${fmt(su.C.cost)} 元，全開要 ${fmt(su.A.cost)} 元。` +
    `第二個豪雨：預報晴天、實際 10 點轉豪雨，智慧排程下修預測、提前開機，安全層也介入；固定定時傍晚跌破 4.0，累計 ${cb.versusFixed.riskB} 分鐘，智慧排程是 0，代價是電費比定時多花 ${pct(cb.versusFixed.costDiff)}%。` +
    `第三個斷網：16 到 18 點斷網，硬體接管強制全開，額外電費 ${ou.takeoverExtraYuan} 元。網路不穩時改播附錄的備用錄影。`);
}

// =====================================================================
pres.addSection({ title: '月報與商業價值' });
// 11 天氣敏感度 ----------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '月報與商業價值' });
  s.addText('月報結果：天氣敏感度', { placeholder: 'title' });
  const ms = sens.mixes;
  const lo = Math.min(...ms.map((m) => m.saveVsA.min)), hi = Math.max(...ms.map((m) => m.saveVsA.max));
  const riskCmax = Math.max(...ms.map((m) => m.riskC.max));
  const range = (a, b, f = (x) => x) => (f(a) === f(b) ? `${f(a)}` : `${f(a)}–${f(b)}`);
  const vsB = (r) => {
    if (r.max < 0) return { t: `省 ${range(pct(-r.max), pct(-r.min))}%`, c: K.teal };
    if (r.min > 0) return { t: `多花 ${range(pct(r.min), pct(r.max))}%`, c: K.amber };
    return { t: `省 ${pct(-r.min)}% ～ 多花 ${pct(r.max)}%`, c: K.amber };
  };
  const head = riskCmax === 0
    ? [{ text: `比 24 小時全開，電費節省隨天氣在 ${pct(lo)}% 到 ${pct(hi)}% 之間變動，` }, { text: '但缺氧風險在所有天氣下都是 0。', options: { color: K.teal } }]
    : [{ text: `比 24 小時全開，電費節省隨天氣在 ${pct(lo)}% 到 ${pct(hi)}% 之間變動；智慧排程最多仍有 ${fmt(riskCmax)} 分鐘缺氧風險。` }];
  txt(s, head, { x: L, y: TOP - 0.05, w: W, h: 0.95, fontSize: 24, bold: true, lineSpacingMultiple: 1.05 });
  const H = (t) => ({ text: t, options: { bold: true, color: K.muted, fill: { color: K.panel }, fontSize: 18 } });
  const rows = [[H('晴/多雲/陰雨'), H('比全開'), H('比定時'), H('缺氧風險\n定時（分）'), H('缺氧風險\n智慧（分）')]];
  ms.forEach((m) => {
    const v = vsB(m.diffVsB);
    rows.push([
      { text: `${m.mix.sunny}/${m.mix.cloudy}/${m.mix.rainy}`, options: { bold: true } },
      { text: `省 ${range(pct(m.saveVsA.min), pct(m.saveVsA.max))}%`, options: { color: K.teal, bold: true } },
      { text: v.t, options: { color: v.c, bold: true } },
      { text: `${range(m.riskB.min, m.riskB.max, fmt)}`, options: { color: K.red } },
      { text: `${range(m.riskC.min, m.riskC.max, fmt)}`, options: { color: m.riskC.max > 0 ? K.red : K.teal, bold: true } },
    ]);
  });
  s.addTable(rows, {
    x: L, y: 2.55, w: 9.0, colW: [1.9, 1.65, 1.8, 2.1, 1.55], rowH: [0.8, 0.85, 0.85, 0.85],
    fontFace: FONT, fontSize: 20, color: K.text, fill: { color: K.bg }, valign: 'middle', align: 'center',
    border: { type: 'solid', pt: 1, color: K.edge }, margin: 0.06, objectName: 'sensitivity-table',
  });
  txt(s, `每種比例 ${sens.seeds.length} 組隨機天氣 × ${sens.days} 天；範圍為各組最小–最大`, { x: L, y: 6.05, w: 9.0, h: 0.45, fontSize: 18, color: K.muted });
  const t = img(s, 'esg.png', 9.95, 2.55, { w: 2.78, name: 'esg-thumb', alt: 'ESG 報表截圖' });
  txt(s, 'ESG 報表（50/30/20）', { x: 9.95, y: 2.55 + t.h + 0.1, w: 2.78, h: 0.4, fontSize: 18, color: K.muted });
  notes(s, '海洋工程學系', 60,
    `一天的結果可能是運氣，所以我們用 ESG 月報連續模擬 ${sens.days} 天，測試三種天氣比例，每種跑 ${sens.seeds.length} 組不同的隨機天氣。` +
    `跟 24 小時全開比，電費節省從陰雨多的 ${pct(lo)}% 到晴天多的 ${pct(hi)}%：天氣越好、光合作用越強，能省的越多。` +
    `跟固定定時比，晴天多和一般月份智慧排程比較便宜，但陰雨多的月份會${vsB(ms[2].diffVsB).t}，因為它會為了安全提早開機。` +
    `另一方面，固定定時每月累積 ${fmt(Math.min(...ms.map((m) => m.riskB.min)))} 到 ${fmt(Math.max(...ms.map((m) => m.riskB.max)))} 分鐘的缺氧風險，智慧排程在所有組合${riskCmax === 0 ? '都是 0' : `最多 ${fmt(riskCmax)} 分鐘`}。`);
}

// 12 減碳換算 ------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '月報與商業價值' });
  s.addText('減碳換算', { placeholder: 'title' });
  const base = sens.mixes.find((m) => m.label === '預設').runs.find((r) => r.seed === sens.seeds[0]);
  const kWh = base.kWhA - base.kWhC, ef = sens.carbonFactor, co2 = kWh * ef, cost = base.costA - base.costC;
  const steps = [
    [fmt(kWh), 'kWh／月', '少用的電', K.text],
    [fmt(co2), 'kgCO₂e／月', `× ${ef} kgCO₂e/kWh`, K.teal],
    [(co2 * 12 / 1000).toFixed(1), '公噸 CO₂e／年', '× 12 個月', K.teal],
  ];
  const bw = 3.55, gap = 0.74;
  steps.forEach(([v, u, d, col], i) => {
    const x = L + i * (bw + gap);
    panel(s, x, TOP + 0.4, bw, 2.75, { fill: i === 2 ? K.shoal : K.panel });
    txt(s, d, { x: x + 0.35, y: TOP + 0.65, w: bw - 0.5, h: 0.45, fontSize: 20, color: K.muted });
    txt(s, v, { x: x + 0.35, y: TOP + 1.2, w: bw - 0.5, h: 1.05, fontSize: 56, bold: true, color: col });
    txt(s, u, { x: x + 0.35, y: TOP + 2.3, w: bw - 0.5, h: 0.5, fontSize: 22 });
    if (i < 2) arrow(s, x + bw + 0.1, TOP + 1.78, x + bw + gap - 0.1, TOP + 1.78, K.muted, 3);
  });
  txt(s, [{ text: '同時省下電費 ', options: { color: K.muted } }, { text: `${fmt(cost)} 元／月`, options: { bold: true, color: K.amber } },
    { text: `，一年約 ${(cost * 12 / 10000).toFixed(1)} 萬元`, options: { color: K.muted } }], { x: L, y: 4.85, w: W, h: 0.55, fontSize: 24 });
  txt(s, [
    { text: `基準：預設天氣比例 50/30/20 的 30 天月報，智慧排程對比 24 小時全開。`, options: { breakLine: true } },
    { text: `排碳係數 ${ef} 與電價為佔位值${TBD}；× 12 未考慮季節差異（非夏月電價、水溫）。`, options: { color: K.amber } },
  ], { x: L, y: 5.6, w: W, h: 0.95, fontSize: 20, color: K.muted, paraSpaceAfter: 4 });
  notes(s, '海洋工程學系', 45,
    `接著把省下的電換算成碳排。以預設天氣比例的月報為例，智慧排程每月比全開少用 ${fmt(kWh)} 度電，乘上每度 ${ef} 公斤的排碳係數，約減少 ${fmt(co2)} 公斤二氧化碳當量；` +
    `直接乘 12 個月，一年約 ${(co2 * 12 / 1000).toFixed(1)} 公噸，同時省下約 ${(cost * 12 / 10000).toFixed(1)} 萬元電費。` +
    '要提醒兩點：第一，排碳係數和電價都是佔位值，還要依能源署和台電最新公告查證；第二，乘 12 忽略了非夏月電價和水溫的季節差異，只是數量級的估算。');
}

// 13 商業價值 ------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '月報與商業價值' });
  s.addText('商業價值：誰需要這些數據', { placeholder: 'title' });
  const who = [
    ['養殖戶', K.teal, ['直接省電費', '降低一夜倒池的風險']],
    ['水產通路與餐飲集團', K.amber, ['低碳水產履歷', '供應鏈範疇三減碳數據']],
    ['銀行', K.violet, ['永續績效連結貸款（SLL）', '可驗證的減碳審核數據']],
  ];
  const cw = 3.85, gap = 0.29;
  who.forEach(([h, c, items], i) => {
    const x = L + i * (cw + gap);
    panel(s, x, TOP, cw, 4.2);
    dot(s, x + 0.4, TOP + 0.45, 0.3, c);
    txt(s, h, { x: x + 0.4, y: TOP + 0.95, w: cw - 0.6, h: 1.0, fontSize: 28, bold: true, color: c });
    txt(s, items.map((t, k) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: k < items.length - 1 } })),
      { x: x + 0.4, y: TOP + 2.1, w: cw - 0.55, h: 1.8, fontSize: 22, paraSpaceAfter: 10 });
  });
  txt(s, '每一度電、每一公斤碳排都有逐分鐘紀錄，數據本身就是產品。', { x: L, y: 6.0, w: W, h: 0.6, fontSize: 26, bold: true, color: K.teal, valign: 'middle' });
  notes(s, '機械工程學系', 45,
    '這套系統對誰有價值？第一是養殖戶：直接省電費，也降低一夜倒池的風險。第二是水產通路和餐飲集團：他們越來越需要計算供應鏈的範疇三排放，我們逐分鐘記錄的用電和碳排，可以變成低碳水產的履歷。' +
    '第三是銀行：永續績效連結貸款會依減碳表現調整條件，需要可驗證的數據，而系統的每一度電都有紀錄，可以作為審核依據。這些應用目前是構想，還需要和業者實際訪談驗證。');
}

// =====================================================================
pres.addSection({ title: '結論' });
// 14 結論與限制 ----------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '結論' });
  s.addText('結論與限制', { placeholder: 'title' });
  const pts = [['預測', '讓省電成為可能'], ['安全分層', '讓省電不冒險'], ['數據', '讓減碳可被驗證']];
  pts.forEach(([a, b], i) => {
    const y = TOP + 0.1 + i * 1.62;
    panel(s, L, y, 6.7, 1.38);
    txt(s, [{ text: a, options: { bold: true, color: K.teal } }, { text: b }], { x: L + 0.4, y, w: 6.1, h: 1.38, fontSize: 32, valign: 'middle' });
  });
  const x = 7.65, w = 5.08;
  panel(s, x, TOP + 0.1, w, 2.55, { fill: '2A2418' });
  txt(s, '限制', { x: x + 0.35, y: TOP + 0.28, w: 4, h: 0.5, fontSize: 24, bold: true, color: K.amber });
  txt(s, ['模型參數為校正假設值', '電價與排碳係數為佔位值', '尚無實際魚塭量測驗證'].map((t, k, arr) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: k < arr.length - 1 } })),
    { x: x + 0.35, y: TOP + 0.85, w: w - 0.6, h: 1.65, fontSize: 22, paraSpaceAfter: 6 });
  panel(s, x, TOP + 2.9, w, 1.95);
  txt(s, '未來工作', { x: x + 0.35, y: TOP + 3.08, w: 4, h: 0.5, fontSize: 24, bold: true, color: K.teal });
  txt(s, ['接上真實溶氧與用電感測器', '用實際魚塭數據重新校正'].map((t, k, arr) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: k < arr.length - 1 } })),
    { x: x + 0.35, y: TOP + 3.65, w: w - 0.6, h: 1.1, fontSize: 22, paraSpaceAfter: 6 });
  const riskCmax = Math.max(...sens.mixes.map((m) => m.riskC.max));
  notes(s, '資訊工程學系', 60,
    `總結三點。第一，預測讓省電成為可能：知道溶氧未來怎麼變，才敢在白天和尖峰關水車。第二，安全分層讓省電不冒險：${riskCmax === 0 ? '我們所有月報模擬中，智慧排程的缺氧風險都是 0' : '安全層在預報失準時兜底'}。第三，數據讓減碳可被驗證。` +
    '我們也要誠實說明限制：模型參數是校正後的假設值，電價和排碳係數是佔位值，也還沒有實際魚塭的量測驗證。未來希望接上真實的溶氧和用電感測器，並用實際魚塭數據重新校正模型。謝謝。');
}

// 15 謝謝聆聽 ------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'COVER', sectionTitle: '結論' });
  s.addImage({ path: A('sim-rain-2400.png'), x: 0, y: 0, w: 13.333, h: 7.5, objectName: 'thanks-bg', altText: '豪雨情境網站截圖' });
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: K.bg, transparency: 15 }, line: { color: K.bg, width: 0 }, objectName: 'thanks-mask' });
  txt(s, '謝謝聆聽', { x: L, y: 2.2, w: 9, h: 1.3, fontSize: 66, bold: true });
  txt(s, 'Q & A', { x: L, y: 3.55, w: 6, h: 0.9, fontSize: 44, bold: true, color: K.teal });
  txt(s, 'potatocancode.github.io/smart-aquaculture-twin', { x: L, y: 4.75, w: 9, h: 0.5, fontSize: 22, color: K.muted });
  notes(s, '全體', 0,
    '謝謝大家聆聽，歡迎提問。Q&A 可以翻到後面的附錄：附錄 A 是完整參數表，每個參數都標了單位和來源類型（假設值、校正值、需求規格或待查證）；' +
    '附錄 B 解釋「為什麼全開時 DO 也只有約 4.3」；附錄 C 是 Demo 的備用錄影。被問到電價或碳排係數時，請說明目前是佔位值，正在依台電與能源署公告查證；' +
    '被問到模型可信度時，說明參數經過三項行為校正，並有自動化測試驗證，但還沒有實測數據。');
}

// =====================================================================
pres.addSection({ title: '附錄' });
// 16–18 參數表 -----------------------------------------------------------
{
  const PAGES = 3, per = Math.ceil(prm.rows.length / PAGES); // 20pt 字，每頁 9 列
  for (let p = 0; p < PAGES; p++) {
    const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '附錄' });
    s.addText(`附錄 A　參數表（${p + 1}/${PAGES}）`, { placeholder: 'title' });
    const H = (t) => ({ text: t, options: { bold: true, color: K.muted, fill: { color: K.panel } } });
    const rows = [[H('參數'), H('數值'), H('單位'), H('來源')]];
    prm.rows.slice(p * per, (p + 1) * per).forEach(([n, v, u, src]) => {
      rows.push([{ text: n }, { text: v, options: { bold: true, color: K.teal, align: 'right' } }, { text: u, options: { color: K.muted } },
        { text: src, options: { color: src.includes('待查證') ? K.amber : K.text } }]);
    });
    s.addTable(rows, {
      x: L, y: 1.45, w: W, colW: [3.6, 2.5, 1.95, 4.083], rowH: 0.48,
      fontFace: FONT, fontSize: 20, color: K.text, fill: { color: K.bg }, valign: 'middle',
      border: { type: 'solid', pt: 0.75, color: K.edge }, margin: [0.03, 0.12, 0.03, 0.12], objectName: `params-${p + 1}`,
    });
    notes(s, '被問到的系所', 0,
      '這是模型用到的全部參數，數值直接從程式的 config.ts 讀出。來源分成幾類：「需求規格」是課程題目或我們設計時訂下的條件；「假設值」是合理但未實測的設定；' +
      '「校正值」是調整到讓模型重現三個典型行為：不開水車清晨跌破 3、下午過飽和到 8 至 12、四台全開夜間維持 4.5 以上；標「待查證」的是需要外部公告或文獻核對的數字，例如電價、排碳係數和水車規格。');
  }
}

// 18 為什麼全開也只有 4.3 ------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '附錄' });
  const nb = scn.nightBalance;
  s.addText(`附錄 B　為什麼全開時 DO 也只有約 ${nb.doA.toFixed(1)}？`, { placeholder: 'title' });
  const t = img(s, 'sim-rain-2400.png', L, TOP, { w: 6.9, name: 'rain-2400', alt: '豪雨情境 24:00 截圖' });
  txt(s, '豪雨情境 24:00：傳統全開整天最低 DO ' + nb.doA.toFixed(2) + ' mg/L', { x: L, y: TOP + t.h + 0.1, w: 6.9, h: 0.4, fontSize: 18, color: K.muted });
  const x = 7.85, w = 4.88;
  const pts = [
    ['補氧與差距成正比', `速率 ∝ (DO_sat − DO)：DO ${nb.doA.toFixed(1)} 時離飽和 ${nb.sat.toFixed(1)} 只差 ${(nb.sat - nb.doA).toFixed(1)}`],
    ['夜間耗氧補不贏', `${nb.n} 台全開每小時補 ${nb.supplyAllOn.toFixed(2)}，呼吸卻耗 ${nb.respiration.toFixed(2)} mg/L`],
    ['關鍵是提早開機', '掉下去很難拉回，要靠預測先補'],
  ];
  pts.forEach(([h, d], i) => {
    const y = TOP + i * 1.72;
    panel(s, x, y, w, 1.55);
    txt(s, h, { x: x + 0.3, y: y + 0.15, w: w - 0.5, h: 0.5, fontSize: 24, bold: true, color: i === 2 ? K.teal : K.amber });
    txt(s, d, { x: x + 0.3, y: y + 0.68, w: w - 0.45, h: 0.8, fontSize: 20, color: K.text });
  });
  notes(s, '海洋工程學系（Q&A）', 0,
    `如果被問到「全開為什麼 DO 也只有 ${nb.doA.toFixed(1)}」：豪雨讓白天產氧大減，傍晚的起點就偏低。增氧速率跟 DO_sat 減 DO 成正比，${nb.tempC} 度時飽和值約 ${nb.sat.toFixed(1)}，` +
    `DO 在 ${nb.doA.toFixed(1)} 時差距只有 ${(nb.sat - nb.doA).toFixed(1)}，${nb.n} 台全開加上自然復氧每小時只能補 ${nb.supplyAllOn.toFixed(2)}，但夜間呼吸每小時要耗掉 ${nb.respiration.toFixed(2)}，所以補不贏。` +
    '這也是智慧排程要「事先預測、提早開機」的原因：在 DO 還高的時候先存一點，比掉下去之後再救容易得多。');
}

// 19 Demo 備用影片 -------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '附錄' });
  s.addText('附錄 C　Demo 備用錄影', { placeholder: 'title' });
  const v = [['晴天', K.teal], ['豪雨', K.amber], ['斷網', K.red]];
  const vw = 3.85, vh = vw * 9 / 16, gap = 0.29;
  v.forEach(([n, c], i) => {
    const x = L + i * (vw + gap), y = 2.2;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: vw, h: vh, rectRadius: 0.1, fill: { color: K.panel }, line: { color: c, width: 2, dashType: 'dash' }, objectName: `video-${i + 1}` });
    txt(s, [{ text: n, options: { bold: true, color: c, fontSize: 30, breakLine: true } }, { text: '〔插入錄影〕', options: { color: K.muted, fontSize: 20 } }],
      { x, y, w: vw, h: vh, align: 'center', valign: 'middle' });
  });
  txt(s, '網路不穩或網頁無法開啟時，改播這三段錄影（插入：插入 → 視訊 → 此裝置）', { x: L, y: 4.85, w: W, h: 0.9, fontSize: 22, color: K.muted });
  notes(s, '資訊工程學系（備用）', 0,
    '這頁是 Demo 的備案。正式報告前，請組員在網頁上依序錄好晴天、豪雨、斷網三段操作，每段約 60 到 80 秒，錄影時用 1x 或 2x 倍速，並把滑鼠移到畫面外；' +
    '錄好後在 PowerPoint 用「插入 → 視訊 → 此裝置」放進三個虛線框，刪掉框內文字，並設定成按一下就播放。若現場網路不穩或筆電無法開網頁，就切到這頁，用同一套講稿逐段說明。');
}

pres.writeFile({ fileName: OUT }).then(async () => {
  // 去掉 ZIP 內的資料夾項目（OneDrive 等雲端同步開啟時可能出錯）
  const JSZip = require(require.resolve('jszip', { paths: [require.resolve('pptxgenjs')] }));
  const src = await JSZip.loadAsync(fs.readFileSync(OUT));
  const dst = new JSZip();
  // 只複製檔案；注意 JSZip 的 remove(資料夾) 會連同底下檔案一起刪，不能用
  for (const [name, f] of Object.entries(src.files)) {
    if (!f.dir) dst.file(name, await f.async('nodebuffer'), { createFolders: false });
  }
  fs.writeFileSync(OUT, await dst.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('wrote', OUT);
});
