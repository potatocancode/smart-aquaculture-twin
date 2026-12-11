/**
 * 期末報告 v2：presentation/智慧低碳養殖_期末報告_v2.pptx
 * 風格：紀實攝影風為主（白底內容頁＋滿版照片），章節頁、Demo 頁與「0 分鐘」頁用深海漸層，大數字頁用 Bahnschrift 粗體。
 * 數字全部讀自 ../assets/*.json（npm run data 產生），不在這裡手寫。
 * 執行：npm run deck:v2（需先跑 npm run data、npm run assets、npm run art:v2）
 */
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const A = (f) => path.join(ROOT, 'assets', f);
const J = (f) => JSON.parse(fs.readFileSync(A(f), 'utf8'));
const OUT = process.argv[2] || path.join(ROOT, '智慧低碳養殖_期末報告_v2.pptx');

const sens = J('sensitivity.json');
const cyc = J('do-cycle.json');
const prm = J('params.json');
const scn = J('scenarios.json');
const credits = J('photos/credits.json');
const doMain = J('v2/do-main.json');

// ---------- 色彩與字體 ----------
const K = {
  // 內容頁底色：暖米白 F4EDE2（取樣自 design-reference 的 Canva 範本）；tint／line 跟著改成暖色
  ink: '0B2A3C', teal: '0F7C74', amber: 'C9771A', red: 'C8372D', muted: '5B6B75', bg: 'F4EDE2', tint: 'E9E0D0', line: 'D6CCBA',
  tealTint: 'DCE6DC', amberTint: 'F3E2C8', redTint: 'F1D9D2',
  // 深色頁
  dText: 'E8F4F4', aqua: '4FE3D0', dAmber: 'F5B544', dRed: 'FF6B6B', dMuted: '9CC3C8',
};
const FONT = 'Microsoft JhengHei';
const NUM = 'Bahnschrift';
const TBD = '〔待查證〕';
const W = 13.333, H = 7.5, L = 0.8, CW = W - 2 * L;

// ---------- 小工具 ----------
const pct = (x) => Math.round(x * 100);
const fmt = (x) => Math.round(x).toLocaleString('en-US');
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const rng = (a, b, f = (x) => x) => (f(a) === f(b) ? `${f(a)}` : `${f(a)} 到 ${f(b)}`);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

function imgSize(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0x89) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  let i = 2; // JPEG：找 SOF 標記
  while (i < b.length) {
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc2) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  throw new Error('unknown image ' + file);
}
/** 依原始比例放圖（給 w 或 h 其一） */
function img(s, file, x, y, { w, h, name, alt } = {}) {
  const sz = imgSize(A(file));
  const r = sz.h / sz.w;
  if (w && !h) h = w * r;
  else if (h && !w) w = h / r;
  s.addImage({ path: A(file), x, y, w, h, objectName: name ?? file, altText: alt ?? file });
  return { w, h };
}
/** 照片裁切填滿 (x,y,w,h)，不變形 */
function photo(s, file, x, y, w, h, alt) {
  const sz = imgSize(A(file));
  s.addImage({ path: A(file), x, y, w, h, sizing: { type: 'cover', w, h }, objectName: `photo-${path.basename(file)}`, altText: alt ?? file });
}
function txt(s, text, o) {
  s.addText(text, { fontFace: FONT, color: K.ink, margin: 0, isTextBox: true, valign: 'top', ...o });
}
function notes(s, dept, sec, body) {
  s.addNotes(`【主講】${dept}\n【預估時間】${sec ? `${sec} 秒` : 'Q&A 時使用'}\n\n${body}`);
  s._sec = sec;
}
function arrow(s, x1, y1, x2, y2, color, width = 3) {
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, flipV: y2 < y1,
    line: { color, width, endArrowType: 'triangle' }, objectName: 'arrow',
  });
}
function dot(s, x, y, d, color) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { type: 'none' }, objectName: 'dot' });
}

// ---------- 簡報與版面 ----------
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.title = '智慧低碳養殖：結合水質預測與動態電價之增氧最佳化控制系統';
pres.subject = '海洋永續發展科技概論 期末報告';
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

const num = (color) => ({ x: 12.03, y: 7.0, w: 0.8, h: 0.34, fontFace: NUM, fontSize: 16, color, align: 'right' });
const titlePh = { name: 'title', type: 'title', x: L, y: 0.5, w: CW, h: 0.85, fontFace: FONT, fontSize: 40, bold: true, color: K.ink, valign: 'middle', align: 'left', margin: 0 };
pres.defineSlideMaster({ title: 'LIGHT', background: { color: K.bg }, objects: [{ placeholder: { options: titlePh, text: '' } }], slideNumber: num(K.muted) });
pres.defineSlideMaster({ title: 'LIGHT_BARE', background: { color: K.bg }, objects: [], slideNumber: num(K.muted) });
pres.defineSlideMaster({ title: 'DARK', background: { path: A('v2/bg-deep.png') }, objects: [], slideNumber: num(K.dMuted) });
pres.defineSlideMaster({ title: 'PHOTO', background: { color: '0B2A3C' }, objects: [], slideNumber: num('FFFFFF') });
pres.defineSlideMaster({ title: 'COVER', background: { color: '0B2A3C' }, objects: [] });

const slides = [];
function add(master, section) {
  const s = pres.addSlide({ masterName: master, sectionTitle: section });
  s._master = master;
  slides.push(s);
  return s;
}
function title(s, t) {
  s.addText(t, { placeholder: 'title' });
}

/** 章節頁：深色漸層＋發光 DO 曲線＋章號 */
function chapter(section, n, name, sub, dept) {
  const s = add('DARK', section);
  s.addImage({ path: A('v2/line-deep.png'), x: 0, y: 4.35, w: W, h: 3.0, objectName: 'motif-do-line', altText: '溶氧日夜曲線裝飾' });
  txt(s, String(n).padStart(2, '0'), { x: L, y: 1.25, w: 3, h: 0.9, fontFace: NUM, bold: true, fontSize: 48, color: K.aqua });
  txt(s, name, { x: L, y: 2.1, w: 10, h: 1.5, fontSize: 88, bold: true, color: 'FFFFFF' });
  txt(s, sub, { x: L, y: 3.65, w: 11, h: 0.7, fontSize: 30, color: K.dMuted });
  notes(s, dept, 5, `（章節轉場，一句帶過）接下來是第 ${n} 部分：${name}。${sub}。`);
  return s;
}

// ---------- 共用數字 ----------
const MIX_NAME = { '晴多': '晴天多', '預設': '預設', '陰雨多': '陰雨多' };
const mixes = sens.mixes.map((m) => {
  const vsB = m.runs.map((r) => -r.diffVsB);
  const vsA = m.runs.map((r) => r.saveVsA);
  return {
    name: MIX_NAME[m.label] ?? m.label,
    ratio: `${m.mix.sunny}/${m.mix.cloudy}/${m.mix.rainy}`,
    vsB: Math.round(mean(vsB) * 100), vsBmin: pct(Math.min(...vsB)), vsBmax: pct(Math.max(...vsB)),
    vsA: Math.round(mean(vsA) * 100), vsAmin: pct(Math.min(...vsA)), vsAmax: pct(Math.max(...vsA)),
    riskB: m.runs.map((r) => r.riskB), riskC: Math.max(...m.runs.map((r) => r.riskC)),
  };
});
const runsN = sens.mixes.length * sens.seeds.length;
const riskCmax = Math.max(...mixes.map((m) => m.riskC));
const riskBmin = Math.min(...mixes.flatMap((m) => m.riskB)), riskBmax = Math.max(...mixes.flatMap((m) => m.riskB));
const saveAlo = Math.min(...mixes.map((m) => m.vsAmin)), saveAhi = Math.max(...mixes.map((m) => m.vsAmax));
const c = prm.control, a = prm.aerator, nb = scn.nightBalance;
const thrOn = (c.threshold + c.forceOn).toFixed(1), thrOff = (c.threshold + c.release).toFixed(1);
const EF = sens.carbonFactor;

// =====================================================================
// 第 1 章 問題（開場與痛點 2 分）
// =====================================================================
const S1 = '01 問題';
pres.addSection({ title: S1 });
{ // 封面
  const s = add('COVER', S1);
  photo(s, 'photos/qigu-aerial-dusk.jpg', 0, 0, W, H, '台南七股魚塭黃昏空拍');
  s.addImage({ path: A('v2/shade-cover.png'), x: 0, y: 0, w: W, h: H, objectName: 'cover-shade', altText: '漸層遮罩' });
  txt(s, '智慧低碳養殖', { x: L, y: 3.85, w: 10, h: 1.3, fontSize: 72, bold: true, color: 'FFFFFF' });
  txt(s, '預測水質，避開尖峰電價', { x: L, y: 5.15, w: 10, h: 0.65, fontSize: 30, color: 'E6EEF0' });
  txt(s, '第四組　許庭耀　盧恩劭　劉宇軒', { x: L, y: 6.15, w: 11, h: 0.45, fontSize: 20, color: 'C7D3D8' });
  txt(s, '海洋永續發展科技概論 期末報告', { x: L, y: 6.65, w: 11, h: 0.4, fontSize: 16, color: 'A9BAC1' });
  notes(s, '海洋工程學系', 20,
    '各位老師、同學好，我們是海洋永續發展科技概論第四組，組員是許庭耀、盧恩劭、劉宇軒。今天報告的題目是「智慧低碳養殖：結合水質預測與動態電價之增氧最佳化控制系統」。' +
    '背景這張是台南七股的魚塭。我們想回答一個問題：養殖池的水車，能不能在不讓蝦子缺氧的前提下，少開一點、而且開在電價便宜的時段？');
}
chapter(S1, 1, '問題', '為什麼水車要整晚開著', '海洋工程學系');
{ // 大數字：電費佔比
  const s = add('LIGHT_BARE', S1);
  photo(s, 'photos/farm-aerators.jpg', 8.55, 0, W - 8.55, H, '運轉中的養殖池水車');
  txt(s, [
    { text: '2–4', options: { fontFace: NUM, bold: true, fontSize: 190, color: K.ink } },
    { text: ' 成', options: { fontSize: 72, bold: true, color: K.ink } },
  ], { x: L, y: 1.35, w: 7.6, h: 2.9, valign: 'bottom' });
  txt(s, '電費約佔養殖成本', { x: L, y: 4.45, w: 7.4, h: 0.75, fontSize: 40, bold: true });
  notes(s, '海洋工程學系', 35,
    '先講養殖戶面對的問題。根據農政與農情〈水產養殖節電現況及展望〉（陳奕中，2015）與農業部的漁電共生相關文章，電費大約佔養殖生產成本的兩到四成，而增氧水車是池塘養殖主要的用電設備。' +
    '右邊就是水車：馬達帶動葉輪打水，把空氣裡的氧氣打進池子。一個池子常常同時開好幾台，而且一開就是一整晚。');
}
{ // 滿版照片＋主張
  const s = add('PHOTO', S1);
  photo(s, 'photos/dusk-ponds.jpg', 0, 0, W, H, '黃昏時的魚塭');
  s.addImage({ path: A('v2/shade-cover.png'), x: 0, y: 0, w: W, h: H, objectName: 'shade', altText: '漸層遮罩' });
  txt(s, '開太多，浪費錢和碳排', { x: L, y: 3.7, w: 11.5, h: 1.0, fontSize: 48, bold: true, color: 'FFFFFF' });
  txt(s, '開太少，一夜就可能倒池', { x: L, y: 4.8, w: 11.5, h: 1.0, fontSize: 48, bold: true, color: K.dAmber });
  notes(s, '海洋工程學系', 30,
    '為什麼要開這麼多水車？因為溶氧一旦不夠，一個晚上蝦子就可能大量死亡，所以多數養殖戶選最保險的做法：二十四小時全開，或照固定時間開關。' +
    '問題是，開太多浪費錢和碳排，開太少一夜就可能倒池。養殖戶只能憑經驗在兩者之間取捨。');
}
{ // DO 日夜循環
  const s = add('LIGHT', S1);
  title(s, '白天開水車，是花尖峰電價打進用不到的氧');
  img(s, 'v2/do-main.png', 0.6, 1.5, { w: 12.0, name: 'do-cycle-chart', alt: '晴天不開水車的 24 小時溶氧曲線：黎明前低於 4.0 必須開，下午尖峰電價時段可以關' });
  notes(s, '海洋工程學系', 30,
    `這張圖是模型算出來的：晴天、完全不開水車時，一天的溶氧變化。白天藻類行光合作用，溶氧一路上升，${hhmm(cyc.max.minute)} 左右達 ${cyc.max.value.toFixed(1)}，已經過飽和；` +
    `日落後只剩呼吸耗氧，清晨 ${hhmm(cyc.min.minute)} 最低只剩 ${cyc.min.value.toFixed(1)}。紅色區段約 ${hhmm(doMain.mustOn[0] * 60)} 到 ${hhmm(doMain.mustOn[1] * 60)} 低於 4.0，這時候必須開；` +
    '黃色是下午四點到十點的尖峰電價，這時溶氧還很高，可以關。');
}

// =====================================================================
// 第 2 章 方法（架構與分工 2 分、物理模型 2 分、最佳化與安全 1.5 分）
// =====================================================================
const S2 = '02 方法';
pres.addSection({ title: S2 });
chapter(S2, 2, '方法', '預測、最佳化、三層安全', '資訊工程學系');
{ // 四層架構
  const s = add('LIGHT', S2);
  title(s, '四層架構');
  // 版面：四個大方塊橫跨整個內容寬，佔滿 y 1.7–6.7（約頁面 70%）
  const layers = [['感測', K.amber, 'DO'], ['資料', K.ink, '1 min'], ['預測與\n最佳化', K.teal, 'MPC'], ['儀表板\n與告警', K.ink, 'Web']];
  const bw = 2.55, gap = (CW - 4 * bw) / 3, y = 1.75, bh = 3.55;
  layers.forEach(([h, col, tag], i) => {
    const x = L + i * (bw + gap);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
      x, y, w: bw, h: bh, rectRadius: 0.16, fill: { color: i === 2 ? K.tealTint : K.tint },
      line: i === 0 ? { color: K.amber, width: 2.5, dashType: 'dash' } : { type: 'none' }, objectName: `layer-${i + 1}`,
    });
    txt(s, String(i + 1), { x: x + 0.3, y: y + 0.3, w: 1.4, h: 1.1, fontFace: NUM, bold: true, fontSize: 66, color: col });
    txt(s, h, { x: x + 0.3, y: y + 1.55, w: bw - 0.45, h: 1.15, fontSize: 32, bold: true, color: col, valign: 'top' });
    txt(s, tag, { x: x + 0.3, y: y + bh - 0.75, w: bw - 0.45, h: 0.5, fontFace: NUM, fontSize: 22, color: K.muted });
    if (i < 3) arrow(s, x + bw + 0.06, y + bh / 2, x + bw + gap - 0.06, y + bh / 2, K.muted, 3);
  });
  s.addShape(pres.shapes.LINE, { x: L + bw / 2, y: y + bh, w: 0, h: 0.55, line: { color: K.amber, width: 2.25, dashType: 'dash' }, objectName: 'sensor-link' });
  txt(s, '感測層用數位孿生模擬', { x: L, y: y + bh + 0.6, w: CW, h: 0.7, fontSize: 32, bold: true, color: K.amber });
  notes(s, '資訊工程學系', 55,
    '系統分成四層。第一層是感測：量測溶氧、水溫和用電。第二層是資料：把每分鐘的量測和天氣預報、時間電價整合起來。' +
    `第三層是核心：用水質模型預測未來 ${c.horizonH} 小時的溶氧，再用最佳化排出既省錢又安全的水車計畫，每 ${c.replanMin} 分鐘重算一次。第四層是儀表板和告警。` +
    '要特別說明：這學期沒有實體感測器，所以第一層用數位孿生取代，也就是用物理模型模擬池子的溶氧，讓後面三層可以完整運作並驗證。');
}
{ // 三系分工
  const s = add('LIGHT', S2);
  title(s, '三系分工');
  const cols = [['海工', K.teal, '水質模型、減碳'], ['機械', K.amber, '水車與安全硬體'], ['資工', K.ink, '最佳化與網頁']];
  // 每系一張成果縮圖：海工＝DO 日夜曲線、機械＝三層安全圖、資工＝網站截圖
  const cw = 3.6, gap = (CW - 3 * cw) / 2, cy0 = 1.75, ch = 2.55, pad = 0.14;
  cols.forEach(([n, col, d], i) => {
    const x = L + i * (cw + gap);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
      x, y: cy0, w: cw, h: ch, rectRadius: 0.12, fill: { color: 'FFFFFF' }, line: { color: K.line, width: 0.75 },
      shadow: { type: 'outer', color: '000000', opacity: 0.12, blur: 10, offset: 3, angle: 90 }, objectName: `dept-card-${i + 1}`,
    });
    const iw = cw - 2 * pad;
    if (i === 0) {
      const ih = iw * 5.55 / 12.3;
      img(s, 'v2/do-main.png', x + pad, cy0 + (ch - ih) / 2, { w: iw, name: 'thumb-do', alt: '海工成果：DO 日夜曲線' });
    } else if (i === 1) { // 三層安全圖縮小版
      const rings = [[K.teal, K.tealTint], [K.amber, K.amberTint], [K.red, K.redTint]];
      rings.forEach(([lc, fc], k) => {
        const ix = 0.32 * k, iy = 0.42 * k;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
          x: x + 0.3 + ix, y: cy0 + 0.3 + iy, w: cw - 0.6 - 2 * ix, h: ch - 0.6 - 1.2 * iy, rectRadius: 0.1,
          fill: { color: fc }, line: { color: lc, width: 1.75 }, objectName: `thumb-ring-${k}`,
        });
      });
    } else {
      const ih = iw * 9 / 16;
      s.addImage({ path: A('sim-sunny-1400.png'), x: x + pad, y: cy0 + (ch - ih) / 2, w: iw, h: ih, objectName: 'thumb-site', altText: '資工成果：網站即時模擬畫面' });
    }
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + (cw - 1.6) / 2, y: 4.65, w: 1.6, h: 0.72, rectRadius: 0.36, fill: { color: col }, line: { type: 'none' }, objectName: `dept-${i + 1}` });
    txt(s, n, { x: x + (cw - 1.6) / 2, y: 4.65, w: 1.6, h: 0.72, fontSize: 30, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
    txt(s, d, { x, y: 5.6, w: cw, h: 0.65, fontSize: 28, bold: true, align: 'center' });
  });
  notes(s, '三系各一位（每人約 20 秒）', 60,
    '這個專案剛好需要三個系的專業。【海工】我們負責水質物理模型：溶氧怎麼隨光合作用、呼吸和水溫變化，也負責最後的減碳計算。' +
    '【機械】我們負責水車：耗多少電、增氧效率怎麼換算成模型參數，以及斷網時的硬體保護。' +
    '【資工】我們負責最佳化演算法、模擬引擎和等一下 Demo 的網頁。接下來就依這個順序說明。');
}
{ // 溶氧方程式
  const s = add('LIGHT', S2);
  title(s, '溶氧＝產氧－耗氧＋補氧');
  img(s, 'v2/eq-do.png', 0, 2.35, { h: 1.12, name: 'eq-do', alt: 'dDO/dt = P − R + (K_nat + n·K_aer)(DO_sat − DO)' });
  const terms = [[['P'], '光合產氧', K.amber], [['R'], '呼吸耗氧', K.red], [['K', 'nat'], '自然復氧', K.muted], [['n·K', 'aer'], '水車增氧', K.teal]];
  const tw = CW / 4;
  terms.forEach(([sym, h, col], i) => {
    const x = L + i * tw;
    txt(s, sym.map((t, k) => ({ text: t, options: k ? { subscript: true } : {} })), { x, y: 4.65, w: tw - 0.2, h: 0.6, fontSize: 32, italic: true, color: col, fontFace: 'Cambria Math' });
    txt(s, h, { x, y: 5.3, w: tw - 0.2, h: 0.7, fontSize: 32, bold: true });
  });
  notes(s, '海洋工程學系', 40,
    '這是整個系統的核心方程式，描述溶氧每一分鐘怎麼變化。P 是光合作用產氧，跟日照有關；R 是蝦子、底泥和水中微生物的呼吸耗氧；' +
    '括號裡是補氧：K_nat 是水面自然復氧，n 乘 K_aer 是 n 台水車的增氧。補氧速度乘上的是 DO_sat 減 DO，也就是「離飽和還差多少」，這是下一頁的重點。');
  s._centerEq = true;
}
{ // 飽和的洞見：左文右圖
  const s = add('LIGHT_BARE', S2);
  photo(s, 'photos/aerator-splash.jpg', 7.4, 0, W - 7.4, H, '水車打水');
  txt(s, '越接近飽和，\n水車越打不進去', { x: L, y: 2.0, w: 6.3, h: 2.2, fontSize: 48, bold: true, lineSpacingMultiple: 1.05, valign: 'bottom' });
  txt(s, '過飽和時，反而把氧打出水面', { x: L, y: 4.55, w: 6.3, h: 0.6, fontSize: 28, color: K.teal, bold: true });
  notes(s, '海洋工程學系', 25,
    '補氧速度跟 DO_sat 減 DO 成正比，所以 DO 越接近飽和，水車越打不進去。如果白天已經過飽和，這一項變成負的，水車反而把氧氣打出水面，也就是脫氣。' +
    '這就是白天開水車特別浪費的原因：花了電，氧氣卻跑掉了。');
}
{ // 水車規格
  const s = add('LIGHT', S2);
  title(s, '一台水車能補多少氧');
  const stats = [[`${a.kW}`, 'kW', '單台功率'], [`${a.sae}`, 'kg O₂/kWh', '增氧效率 SAE'], [a.kAer.toFixed(4), '1/h', '每台增氧係數']];
  const sw = CW / 3;
  stats.forEach(([v, u, l], i) => {
    const x = L + i * sw;
    txt(s, [{ text: v, options: { fontFace: NUM, bold: true, fontSize: 72, color: i === 2 ? K.teal : K.ink } }, { text: `  ${u}`, options: { fontSize: 20, color: K.muted } }], { x, y: 1.65, w: sw - 0.2, h: 1.25, valign: 'bottom' });
    txt(s, l, { x, y: 2.95, w: sw - 0.2, h: 0.55, fontSize: 26, bold: true });
  });
  img(s, 'v2/eq-kaer.png', 0, 4.2, { h: 1.55, name: 'eq-kaer', alt: 'K_aer = P_kW × SAE × 1000 / (V × DO_sat(20°C, S=0))' });
  s._centerEq = true;
  notes(s, '機械工程學系', 35,
    `機械系負責把水車規格轉成模型參數。每池 ${a.count} 台、每台 ${a.kW} kW，約 ${(a.kW / 0.7457).toFixed(0)} 匹馬力。SAE 取 ${a.sae}，也就是每度電打進 ${a.sae} 公斤氧；` +
    `Boyd 1998 年整理的槳葉式水車測試平均 2.2、範圍 1.1 到 3.0，我們取範圍內偏保守的值。功率乘 SAE 是每小時打進的氧量，除以 ${fmt(a.volume)} 立方公尺池水和標準飽和溶氧，得到每台約 ${a.kAer.toFixed(3)} 每小時的增氧係數。`);
}
{ // 電費與碳排
  const s = add('LIGHT', S2);
  title(s, '電費、碳排怎麼算');
  const rows = [['電費', K.amber, 'v2/eq-cost.png'], ['碳排', K.teal, 'v2/eq-co2.png']];
  rows.forEach(([l, col, f], i) => {
    const y = 1.85 + i * 1.6;
    txt(s, l, { x: L, y, w: 1.6, h: 1.1, fontSize: 36, bold: true, color: col, valign: 'middle' });
    img(s, f, L + 1.9, y, { h: 1.1, name: path.basename(f, '.png') });
  });
  txt(s, [{ text: `EF ＝ ${EF}`, options: { fontFace: NUM, bold: true, color: K.teal } }, { text: '　能源署 114 年度', options: { color: K.ink } }], { x: L, y: 5.25, w: CW, h: 0.6, fontSize: 26 });
  const tw = prm.tariff;
  txt(s, [{ text: 'c(t)', options: { fontFace: 'Cambria Math', italic: true, color: K.amber } }, { text: '　台電低壓三段式電價（農漁業適用）', options: { color: K.ink } }], { x: L, y: 5.95, w: CW, h: 0.6, fontSize: 26 });
  notes(s, '機械工程學系', 20,
    `有了用電量，電費和碳排都是一行公式：台數乘功率乘時間，再乘上那個時段的電價，就是電費；乘上排碳係數，就是碳排。排碳係數用經濟部能源署公布的 114 年度電力排碳係數，每度 ${EF} 公斤。` +
    `電價用台電「農漁業適用低壓電力三段式時間電價」：夏月平日尖峰下午四點到十點每度 ${tw.peak} 元、半尖峰 ${tw.semi} 元、離峰 ${tw.off} 元；週六、週日比較便宜，月報第一天設為週一，週末套用對應電價。`);
}
{ // MPC
  const s = add('LIGHT', S2);
  title(s, `每 ${c.replanMin} 分鐘，重排未來 ${c.horizonH} 小時`);
  // 版面：四步驟橫跨整個內容寬，下方回授箭頭，再下方是目標函數（圖佔 y 1.75–6.6）
  const bw = 2.5, bh = 2.05, y0 = 1.8, gx = (CW - 4 * bw) / 3;
  const nodes = [['預測', K.teal, K.tealTint], ['規劃', K.teal, K.tealTint], ['執行', K.amber, K.amberTint], ['量測', K.amber, K.amberTint]];
  nodes.forEach(([t, col, fc], i) => {
    const x = L + i * (bw + gx);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: y0, w: bw, h: bh, rectRadius: 0.16, fill: { color: fc }, line: { type: 'none' }, objectName: `mpc-${i}` });
    txt(s, String(i + 1), { x: x + 0.25, y: y0 + 0.18, w: 0.8, h: 0.5, fontFace: NUM, bold: true, fontSize: 24, color: col });
    txt(s, t, { x, y: y0 + 0.35, w: bw, h: bh - 0.35, fontSize: 40, bold: true, color: col, align: 'center', valign: 'middle' });
    if (i < 3) arrow(s, x + bw + 0.06, y0 + bh / 2, x + bw + gx - 0.06, y0 + bh / 2, K.muted, 3);
  });
  // 回授：量測 → 預測
  const xa = L + bw / 2, xb = L + 3 * (bw + gx) + bw / 2, yb = y0 + bh + 0.55;
  const ln = { color: K.muted, width: 3 };
  s.addShape(pres.shapes.LINE, { x: xb, y: y0 + bh + 0.06, w: 0, h: yb - y0 - bh - 0.06, line: { ...ln }, objectName: 'loop-down' });
  s.addShape(pres.shapes.LINE, { x: xa, y: yb, w: xb - xa, h: 0, line: { ...ln }, objectName: 'loop-back' });
  arrow(s, xa, yb, xa, y0 + bh + 0.06, K.muted, 3);
  txt(s, '目標：電費＋λ×碳排最小', { x: L, y: 4.75, w: CW, h: 0.65, fontSize: 30, bold: true, align: 'center' });
  img(s, 'v2/eq-obj.png', 0, 5.6, { h: 0.9, name: 'eq-obj', alt: '目標函數' });
  s._centerEq = true;
  notes(s, '資訊工程學系', 50,
    `資工系負責排程，我們用模型預測控制 MPC。目標是讓未來 ${c.horizonH} 小時的電費加上 λ 乘碳排最小；λ 是影子碳價，參考碳費一般費率每公噸 300 元，也就是每公斤 ${c.lambda} 元。` +
    '要說明的是，養殖場的排放規模不在碳費徵收範圍內，這個權重只是把碳排放進決策。' +
    `限制條件是預測溶氧要高於 ${c.threshold.toFixed(1)} 加 ${c.margin} 的裕度、台數為整數、避免馬達頻繁啟停，細節在附錄。執行方式是上面的循環：預測、規劃、只執行第一步，再用最新量測重來，每 ${c.replanMin} 分鐘一次。`);
}
{ // 三層安全
  const s = add('LIGHT', S2);
  title(s, '省電永遠排在安全後面');
  const rings = [
    [L + 1.6, 1.7, 8.5, 5.0, K.teal, K.tealTint, 'MPC', `預測預留 ${c.margin} 裕度`],
    [L + 2.15, 3.05, 7.4, 3.15, K.amber, K.amberTint, '安全層', `低於 ${thrOn} 全開`],
    [L + 2.7, 4.4, 6.3, 1.35, K.red, K.redTint, '硬體', '斷網即全開'],
  ];
  rings.forEach(([x, y, w, h, col, fill, t, d], i) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.2, fill: { color: fill }, line: { color: col, width: 2.5 }, objectName: `ring-${i}` });
    txt(s, [{ text: t, options: { bold: true, color: col } }, { text: `　${d}`, options: { color: K.ink } }], { x: x + 0.35, y: y + 0.28, w: w - 0.6, h: 0.65, fontSize: 26 });
  });
  notes(s, '機械工程學系', 40,
    `省電不能拿安全去換，所以我們設計了三層保護，由外到內。最外層是 MPC，本身就預留 ${c.margin} 的裕度；` +
    `第二層是安全層，它不看預測、只看量測：實測 DO 低於 ${thrOn} 就立刻全開，回到 ${thrOff} 才交還給 MPC；` +
    '最內層是硬體 fail-safe：控制器和水車之間一旦斷線，硬體直接把水車全開。越內層邏輯越簡單，越不依賴網路和演算法。');
}

// =====================================================================
// 第 3 章 驗證（Demo 4 分、月報 1 分 20 秒）
// =====================================================================
const S3 = '03 驗證';
pres.addSection({ title: S3 });
chapter(S3, 3, '驗證', '現場 Demo 與 30 天月報', '資訊工程學系');
{ // Demo
  const s = add('DARK', S3);
  txt(s, '現場 Demo', { x: L, y: 0.6, w: 6.5, h: 1.1, fontSize: 60, bold: true, color: 'FFFFFF' });
  const sc = [['晴天', '避開尖峰', K.aqua], ['豪雨', '預測修正與安全層', K.dAmber], ['斷網', '硬體接管', K.dRed]];
  sc.forEach(([n, d, col], i) => {
    const y = 2.05 + i * 0.95;
    dot(s, L, y + 0.2, 0.36, col);
    txt(s, n, { x: L + 0.6, y, w: 1.3, h: 0.8, fontSize: 32, bold: true, color: col, valign: 'middle' });
    txt(s, d, { x: L + 1.95, y, w: 4.3, h: 0.8, fontSize: 28, color: K.dText, valign: 'middle' });
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: L, y: 5.0, w: 1.75, h: 1.75, rectRadius: 0.1, fill: { color: 'FFFFFF' }, line: { type: 'none' }, objectName: 'qr-bg' });
  img(s, 'qr-site.png', L + 0.1, 5.1, { w: 1.55, name: 'qr', alt: '網站 QR code' });
  txt(s, 'potatocancode.github.io/\nsmart-aquaculture-twin', { x: L + 2.0, y: 5.45, w: 4.3, h: 0.9, fontSize: 18, color: K.dMuted, valign: 'middle' });
  img(s, 'v2/mock-sunny.png', 6.55, 1.25, { w: 6.4, name: 'mock-sunny', alt: '網站晴天情境截圖（筆電外框）' });
  const su = scn.sunny.runs, cb = scn.cloudBurst, ou = scn.outage;
  notes(s, '資訊工程學系（操作網頁）', 235,
    `接下來切到網頁做現場 Demo，大約 4 分鐘。第一個晴天：請看下午 DO 過飽和時，智慧排程把水車全關，並避開 16 點開始的尖峰；一天電費 ${fmt(su.C.cost)} 元，全開要 ${fmt(su.A.cost)} 元。` +
    `第二個豪雨：預報晴天、實際 10 點轉豪雨，智慧排程下修預測、提前開機，安全層也介入；固定定時傍晚跌破 4.0，累計 ${cb.versusFixed.riskB} 分鐘，智慧排程是 0，代價是電費比定時多花 ${pct(cb.versusFixed.costDiff)}%。` +
    `第三個斷網：16 到 18 點斷網，硬體接管強制全開，額外電費 ${ou.takeoverExtraYuan} 元。網路不穩時改播附錄的備用錄影。`);
}
{ // 月報：筆電截圖
  const s = add('LIGHT', S3);
  title(s, '一天可能是運氣，所以跑 30 天');
  txt(s, String(runsN), { x: L, y: 1.9, w: 3.6, h: 1.9, fontFace: NUM, bold: true, fontSize: 130, color: K.teal });
  txt(s, '次月模擬', { x: L, y: 3.85, w: 3.6, h: 0.65, fontSize: 32, bold: true });
  txt(s, `${sens.mixes.length} 種天氣比例\n× ${sens.seeds.length} 組亂數`, { x: L, y: 4.7, w: 3.6, h: 1.2, fontSize: 26, color: K.muted });
  img(s, 'v2/mock-esg.png', 4.75, 1.55, { w: 7.8, name: 'mock-esg', alt: 'ESG 月報頁面截圖（筆電外框）' });
  notes(s, '海洋工程學系', 20,
    `一天的結果可能是運氣，所以我們用網站的 ESG 月報連續模擬 ${sens.days} 天，測試三種天氣比例：晴天多、預設、陰雨多，每種跑 ${sens.seeds.length} 組不同的隨機天氣，總共 ${runsN} 次月模擬。`);
}
{ // 天氣敏感度長條
  const s = add('LIGHT', S3);
  title(s, '天氣越差，省得越少');
  txt(s, '比定時排程', { x: L, y: 1.5, w: 6, h: 0.55, fontSize: 26, color: K.muted });
  const ox = L, oy = 2.35, ow = CW, oh = 4.2;
  const labelW = 3.6, valW = 2.4;
  const vals = mixes.map((m) => m.vsB);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  const plotX = ox + labelW + 0.2, plotW = ow - labelW - 0.2 - valW;
  const scale = plotW / (hi - lo), zeroX = plotX + -lo * scale;
  const rowH = oh / mixes.length, barH = 0.78;
  mixes.forEach((m, i) => {
    const cy = oy + rowH * i + rowH / 2;
    txt(s, [{ text: m.name, options: { bold: true } }, { text: `  ${m.ratio}`, options: { color: K.muted, fontFace: NUM } }], { x: ox, y: cy - 0.35, w: labelW, h: 0.7, fontSize: 28, valign: 'middle' });
    const len = Math.abs(m.vsB) * scale, neg = m.vsB < 0;
    const bx = neg ? zeroX - len : zeroX;
    s.addShape(pres.shapes.RECTANGLE, { x: bx, y: cy - barH / 2, w: len, h: barH, fill: { color: neg ? K.amber : K.teal }, line: { type: 'none' }, objectName: `bar-${i}` });
    txt(s, neg ? `多花約 ${-m.vsB}%` : `省約 ${m.vsB}%`, { x: neg ? zeroX + 0.15 : bx + len + 0.15, y: cy - 0.35, w: valW, h: 0.7, fontSize: 30, bold: true, color: neg ? K.amber : K.ink, valign: 'middle' });
  });
  s.addShape(pres.shapes.LINE, { x: zeroX, y: oy + 0.1, w: 0, h: oh - 0.2, line: { color: K.muted, width: 1.5 }, objectName: 'zero-line' });
  const vs = mixes.map((m) => m.vsB >= 0 ? `${m.name}省 ${m.vsBmin} 到 ${m.vsBmax}%` : `${m.name}多花 ${-m.vsBmax} 到 ${-m.vsBmin}%`).join('、');
  notes(s, '海洋工程學系', 40,
    `跟固定定時排程比，圖上是 ${sens.seeds.length} 組亂數的平均，完整範圍是：${vs}。天氣越好、光合作用越強，白天越能關水車，省得越多；` +
    `陰雨多的月份智慧排程反而比較貴，因為它預測到夜間溶氧會不夠，提早開機。另外，跟 24 小時全開比，智慧排程在所有組合都省 ${saveAlo}% 到 ${saveAhi}%。`);
}
{ // 0 分鐘
  const s = add('DARK', S3);
  txt(s, String(riskCmax), { x: L, y: 0.55, w: 4.5, h: 4.3, fontFace: NUM, bold: true, fontSize: 320, color: K.aqua, valign: 'bottom' });
  txt(s, '分鐘缺氧風險', { x: 5.0, y: 2.65, w: 7.5, h: 1.1, fontSize: 56, bold: true, color: 'FFFFFF' });
  txt(s, `三種天氣、${runsN} 次月模擬`, { x: 5.0, y: 3.85, w: 7.5, h: 0.7, fontSize: 30, color: K.dMuted });
  txt(s, [{ text: '定時排程：每月 ', options: { color: K.dMuted } }, { text: `${fmt(riskBmin)}–${fmt(riskBmax)}`, options: { fontFace: NUM, bold: true, color: K.dAmber } }, { text: ' 分鐘', options: { color: K.dMuted } }],
    { x: L, y: 5.7, w: 11.5, h: 0.7, fontSize: 30 });
  notes(s, '海洋工程學系', 20,
    `省多少會隨天氣變，但安全不會。智慧排程在三種天氣、${runsN} 次月模擬中，溶氧低於 ${c.threshold.toFixed(1)} 的時間全部是 ${riskCmax} 分鐘；` +
    `固定定時沒有預測能力，每月累積 ${fmt(riskBmin)} 到 ${fmt(riskBmax)} 分鐘。這就是為什麼陰雨多的月份多花一點電是值得的。`);
}

// =====================================================================
// 第 4 章 價值（減碳與商業 1 分 10 秒、結論 1 分）
// =====================================================================
const S4 = '04 價值';
pres.addSection({ title: S4 });
chapter(S4, 4, '價值', '減碳與商業應用', '海洋工程學系');
{ // 減碳換算
  const s = add('LIGHT', S4);
  title(s, '省電，就是減碳');
  txt(s, '比 24 小時全開', { x: L, y: 1.45, w: 6, h: 0.55, fontSize: 26, color: K.muted });
  const base = sens.mixes.find((m) => m.label === '預設').runs.find((r) => r.seed === sens.seeds[0]);
  const kWh = base.kWhA - base.kWhC, co2 = kWh * EF, cost = base.costA - base.costC;
  const kWhVsB = base.kWhB - base.kWhC, costVsB = base.costB - base.costC;
  const r100 = (x) => fmt(Math.round(x / 100) * 100);
  const steps = [[fmt(kWh), 'kWh／月', '', K.ink], [fmt(co2), 'kgCO₂e／月', `× ${EF}`, K.teal], [(co2 * 12 / 1000).toFixed(1), '公噸／年', '× 12', K.teal]];
  const bw = 3.35, gap = (CW - 3 * bw) / 2;
  steps.forEach(([v, u, d, col], i) => {
    const x = L + i * (bw + gap);
    if (d) txt(s, d, { x, y: 2.2, w: bw, h: 0.55, fontSize: 24, color: K.muted, fontFace: NUM });
    txt(s, v, { x, y: 2.75, w: bw, h: 1.5, fontFace: NUM, bold: true, fontSize: 84, color: col, valign: 'middle' });
    txt(s, u, { x, y: 4.3, w: bw, h: 0.55, fontSize: 26, bold: true });
    if (i < 2) arrow(s, x + bw - 0.15, 3.5, x + bw + gap - 0.25, 3.5, K.muted, 3);
  });
  txt(s, [{ text: '月省電費約 ', options: { color: K.ink } }, { text: r100(cost), options: { fontFace: NUM, bold: true, color: K.amber } }, { text: ' 元', options: { color: K.ink } }],
    { x: L, y: 5.3, w: CW, h: 0.6, fontSize: 28 });
  txt(s, [{ text: '比定時排程，月少用 ', options: { color: K.muted } }, { text: fmt(kWhVsB), options: { fontFace: NUM, bold: true, color: K.teal } }, { text: ' kWh', options: { color: K.muted, fontFace: NUM } }],
    { x: L, y: 6.0, w: CW, h: 0.6, fontSize: 26 });
  notes(s, '海洋工程學系', 35,
    `把省下的電換算成碳排。這頁比較的對象是 24 小時全開，跟前面「比定時排程」的百分比不同。以預設天氣比例的月報為例，智慧排程每月比全開少用 ${fmt(kWh)} 度電，乘上能源署 114 年度每度 ${EF} 公斤的排碳係數，約減少 ${fmt(co2)} 公斤二氧化碳當量；` +
    `乘 12 一年約 ${(co2 * 12 / 1000).toFixed(1)} 公噸，同時每月省約 ${fmt(cost)} 元電費。如果跟固定定時排程比，每月約少用 ${fmt(kWhVsB)} 度電、省約 ${fmt(costVsB)} 元。` +
    '要提醒：乘 12 是簡化外推，月報只模擬夏月，忽略了季節差異、非夏月電價和水溫變化，只是數量級估算。');
}
{ // 商業價值：左圖右文
  const s = add('LIGHT_BARE', S4);
  photo(s, 'photos/xuejia-village-aerial.jpg', 0, 0, 4.6, H, '台南學甲魚塭與聚落空拍');
  const x = 5.3, w = W - x - L;
  txt(s, '數據給誰用', { x, y: 0.5, w, h: 0.85, fontSize: 40, bold: true, valign: 'middle' });
  const who = [['養殖戶', '省電少倒池', K.teal], ['通路餐飲', '低碳履歷', K.amber], ['銀行', '永續連結貸款', K.ink]];
  who.forEach(([h, d, col], i) => {
    const y = 1.95 + i * 1.6;
    dot(s, x, y + 0.2, 0.42, col);
    txt(s, h, { x: x + 0.75, y: y - 0.05, w: w - 0.75, h: 0.7, fontSize: 34, bold: true, color: col });
    txt(s, d, { x: x + 0.75, y: y + 0.68, w: w - 0.75, h: 0.6, fontSize: 28 });
  });
  notes(s, '機械工程學系', 30,
    '這套系統對誰有價值？第一是養殖戶：直接省電費，也降低一夜倒池的風險。第二是水產通路和餐飲集團：他們需要計算供應鏈的範疇三排放，逐分鐘的用電和碳排紀錄可以變成低碳水產履歷。' +
    '第三是銀行：永續績效連結貸款需要可驗證的減碳數據。這些應用目前是構想，還需要和業者實際訪談驗證。');
}
{ // 結論
  const s = add('LIGHT_BARE', S4);
  const pts = [['預測', '，讓省電成為可能'], ['安全分層', '，讓省電不冒險'], ['數據', '，讓減碳可被驗證']];
  pts.forEach(([k, r], i) => {
    txt(s, [{ text: k, options: { color: K.teal } }, { text: r, options: { color: K.ink } }], { x: L, y: 1.35 + i * 1.65, w: CW, h: 1.2, fontSize: 54, bold: true, valign: 'middle' });
  });
  notes(s, '資訊工程學系', 30,
    `總結三點。第一，預測讓省電成為可能：知道溶氧未來怎麼變，才敢在白天和尖峰關水車。第二，安全分層讓省電不冒險：${runsN} 次月模擬中，智慧排程的缺氧風險都是 ${riskCmax}。` +
    '第三，數據讓減碳可被驗證：每一度電、每一公斤碳排都有逐分鐘紀錄。');
}
{ // 限制
  const s = add('LIGHT', S4);
  title(s, '誠實說明：三個限制');
  const lim = ['參數與 θ 為簡化假設', '年值由夏月外推', '尚無魚塭實測'];
  lim.forEach((t, i) => {
    const y = 1.95 + i * 1.45;
    dot(s, L, y + 0.25, 0.36, K.amber);
    txt(s, t, { x: L + 0.7, y, w: CW - 0.7, h: 0.9, fontSize: 38, bold: true, valign: 'middle' });
  });
  notes(s, '資訊工程學系', 20,
    '我們也要誠實說明限制。第一，模型參數是校正後的假設值；溫度修正係數 θ 等於 1.024，在文獻中是用來修正水車的增氧傳輸係數，我們把它套用在光合作用和呼吸上，是本模型的簡化。' +
    '第二，月報只模擬夏月，一年的減碳量是乘 12 的簡化外推，沒有考慮非夏月電價和水溫。第三，還沒有實際魚塭的量測驗證。');
}
{ // 下一步：滿版照片
  const s = add('PHOTO', S4);
  photo(s, 'photos/xuejia-aerial.jpg', 0, 0, W, H, '台南學甲魚塭空拍');
  s.addImage({ path: A('v2/shade-cover.png'), x: 0, y: 0, w: W, h: H, objectName: 'shade', altText: '漸層遮罩' });
  txt(s, '下一步', { x: L, y: 3.75, w: 6, h: 0.7, fontSize: 32, bold: true, color: K.aqua });
  txt(s, '接上感測器，用真實魚塭校正', { x: L, y: 4.5, w: 11.5, h: 1.0, fontSize: 48, bold: true, color: 'FFFFFF' });
  notes(s, '資訊工程學系', 10, '未來希望接上真實的溶氧和用電感測器，並用實際魚塭的數據重新校正模型。謝謝。');
}
{ // 謝謝
  const s = add('PHOTO', S4);
  photo(s, 'photos/qigu-sunset.jpg', 0, 0, W, H, '七股潟湖夕陽');
  s.addImage({ path: A('v2/shade-cover.png'), x: 0, y: 0, w: W, h: H, objectName: 'shade', altText: '漸層遮罩' });
  txt(s, '謝謝聆聽', { x: L, y: 3.3, w: 9, h: 1.3, fontSize: 72, bold: true, color: 'FFFFFF' });
  txt(s, 'Q & A', { x: L, y: 4.65, w: 6, h: 0.9, fontFace: NUM, bold: true, fontSize: 44, color: K.aqua });
  txt(s, 'potatocancode.github.io/smart-aquaculture-twin', { x: L, y: 5.8, w: 10, h: 0.5, fontSize: 20, color: 'D5E2E6' });
  notes(s, '全體', 0,
    '謝謝大家聆聽，歡迎提問。Q&A 可翻到附錄：A 是完整參數表，每個參數都標了來源類型；B 是 MPC 限制條件；C 解釋「為什麼全開時 DO 也只有約 4.3」；D 是 Demo 備用錄影；最後是參考文獻與圖片來源。' +
    '被問到電價時，說明採用台電電價表附錄二的農漁業適用低壓電力三段式時間電價，月報第一天設為週一、週末套用週六與週日電價；被問到碳費時，說明 λ 是影子碳價，養殖場不在碳費徵收範圍；被問到 DO 閾值 4.0 時，說明這是本研究的設計值。');
}

// =====================================================================
// 附錄
// =====================================================================
const SA = '附錄';
pres.addSection({ title: SA });
{ // A 參數表
  const PAGES = 3, per = Math.ceil(prm.rows.length / PAGES);
  for (let p = 0; p < PAGES; p++) {
    const s = add('LIGHT', SA);
    title(s, `附錄 A　參數表（${p + 1}/${PAGES}）`);
    const Hd = (t) => ({ text: t, options: { bold: true, color: K.muted, fill: { color: K.tint } } });
    const rows = [[Hd('參數'), Hd('數值'), Hd('單位'), Hd('來源')]];
    prm.rows.slice(p * per, (p + 1) * per).forEach(([n, v, u, src]) => {
      rows.push([{ text: n }, { text: v, options: { bold: true, color: K.teal, align: 'right' } }, { text: u, options: { color: K.muted } },
        { text: src, options: { color: src.includes('待查證') ? K.red : K.ink } }]);
    });
    s.addTable(rows, {
      x: L, y: 1.6, w: CW, colW: [3.3, 2.3, 1.7, 4.433], rowH: 0.52,
      fontFace: FONT, fontSize: 17, color: K.ink, fill: { color: 'FBF8F2' }, valign: 'middle',
      border: { type: 'solid', pt: 0.75, color: K.line }, margin: [0.03, 0.12, 0.03, 0.12], objectName: `params-${p + 1}`,
    });
    const hasLambda = prm.rows.slice(p * per, (p + 1) * per).some((r) => r[0].includes('λ'));
    notes(s, '被問到的系所', 0,
      '這是模型用到的全部參數，數值直接從程式的 config.ts 讀出。「需求規格」是題目或設計時訂下的條件；「假設值」是合理但未實測的設定；「校正值」是調整到讓模型重現三個典型行為；' +
      `排碳係數 ${EF} 是能源署 114 年度公告；SAE 1.8 在 Boyd 1998 的範圍內；θ 是假設值；DO 閾值 4.0 是本研究設計值；電價是台電電價表附錄二的農漁業適用低壓電力三段式時間電價；單台功率 1.5 kW 與 r_bio 是假設值。` +
      (hasLambda ? '碳排權重 λ：碳費徵收對象為年排放 2.5 萬公噸以上的電力、燃氣供應業及製造業，養殖場不在範圍內，λ 為影子碳價。' : ''));
  }
}
{ // B MPC 限制條件
  const s = add('LIGHT', SA);
  title(s, '附錄 B　MPC 限制條件');
  const cons = [['v2/eq-cons1.png', '預測 DO 不低於閾值＋裕度'], ['v2/eq-cons2.png', '台數為整數'], ['v2/eq-cons3.png', '最少運轉與停機時間，避免頻繁啟停']];
  cons.forEach(([f, l], i) => {
    const y = 1.8 + i * 1.6;
    img(s, f, L, y, { h: 0.75, name: path.basename(f, '.png') });
    txt(s, l, { x: L, y: y + 0.85, w: CW, h: 0.5, fontSize: 22, color: K.muted });
  });
  notes(s, '資訊工程學系（Q&A）', 0,
    `三個限制：預測溶氧每分鐘都要高於 ${c.threshold.toFixed(1)} 加 ${c.margin}；每個時段的台數是 0 到 ${a.count} 的整數；開機至少 ${c.minOn} 分鐘、關機至少 ${c.minOff} 分鐘，避免馬達頻繁啟停。`);
}
{ // C 為什麼 4.3
  const s = add('LIGHT', SA);
  title(s, `附錄 C　為什麼全開時 DO 也只有約 ${nb.doA.toFixed(1)}？`);
  img(s, 'v2/mock-rain.png', 0.55, 1.6, { w: 6.9, name: 'mock-rain', alt: '豪雨情境 24:00 截圖（筆電外框）' });
  const x = 7.9, w = W - x - L;
  const pts = [
    ['補氧與差距成正比', `DO ${nb.doA.toFixed(1)} 時離飽和 ${nb.sat.toFixed(1)} 只差 ${(nb.sat - nb.doA).toFixed(1)}`],
    ['夜間耗氧補不贏', `${nb.n} 台全開每小時補 ${nb.supplyAllOn.toFixed(2)}，呼吸耗 ${nb.respiration.toFixed(2)} mg/L`],
    ['關鍵是提早開機', '掉下去很難拉回，要靠預測先補'],
  ];
  pts.forEach(([h, d], i) => {
    const y = 1.7 + i * 1.65;
    txt(s, h, { x, y, w, h: 0.55, fontSize: 26, bold: true, color: i === 2 ? K.teal : K.amber });
    txt(s, d, { x, y: y + 0.6, w, h: 0.85, fontSize: 20 });
  });
  notes(s, '海洋工程學系（Q&A）', 0,
    `豪雨讓白天產氧大減，傍晚的起點就偏低。增氧速率跟 DO_sat 減 DO 成正比，${nb.tempC} 度時飽和值約 ${nb.sat.toFixed(1)}，DO 在 ${nb.doA.toFixed(1)} 時差距只有 ${(nb.sat - nb.doA).toFixed(1)}，` +
    `${nb.n} 台全開加自然復氧每小時只能補 ${nb.supplyAllOn.toFixed(2)}，但夜間呼吸每小時耗掉 ${nb.respiration.toFixed(2)}，所以補不贏。這就是智慧排程要事先預測、提早開機的原因。`);
}
{ // D Demo 備用錄影
  const s = add('LIGHT', SA);
  title(s, '附錄 D　Demo 備用錄影');
  // 錄影由 record.mjs 產生（1x 倍速播完 24 小時，約 60 秒）；封面為 24:00 結果畫面
  const v = [['晴天', K.teal, 'sunny'], ['豪雨', K.amber, 'rain'], ['斷網', K.red, 'outage']];
  const vw = 3.6, vh = vw * 9 / 16, gap = (CW - 3 * vw) / 2, y = 2.1;
  v.forEach(([n, col, key], i) => {
    const x = L + i * (vw + gap);
    txt(s, n, { x, y: y - 0.62, w: vw, h: 0.5, fontSize: 26, bold: true, color: col });
    const cover = 'data:image/png;base64,' + fs.readFileSync(A(`video/demo-${key}.png`)).toString('base64');
    s.addMedia({ type: 'video', path: A(`video/demo-${key}.mp4`), cover, x, y, w: vw, h: vh, objectName: `video-${key}` });
  });
  txt(s, '網路不穩時改播錄影，點畫面播放', { x: L, y: y + vh + 0.45, w: CW, h: 0.5, fontSize: 22, color: K.muted });
  notes(s, '資訊工程學系（備用）', 0,
    '這頁是 Demo 的備案：三段錄影依序是晴天、豪雨、斷網，都是網站以 1 倍速播完 24 小時，每段約 60 秒。點一下畫面開始播放；也可以在播放時說明與現場 Demo 相同的重點。');
}
{ // 參考文獻
  const s = add('LIGHT', SA);
  title(s, '參考文獻');
  const refs = [
    ['經濟部能源署（2026）。114 年度電力排碳係數（2026-06-02 公布）。', 'https://www.moeaea.gov.tw/ecw/populace/content/wHandMenuFile.ashx?file_id=17083'],
    ['Boyd, C. E. (1998). Pond water aeration systems. Aquacultural Engineering, 18, 9–40.', 'https://ecowin.org/pdf/documents/Boyd%201998%20pond%20aeration%20systems.pdf'],
    ['數位時代（2024）。碳費拍板1噸300元！哪些企業符合優惠費率A、B？', 'https://www.bnext.com.tw/article/80775/carbon-fee-how-much-2024'],
    ['陳奕中（2015）。水產養殖節電現況及展望。農政與農情，第280期。', 'https://www.moa.gov.tw/ws.php?id=2503585'],
    ['農業部（無日期）。漁電共生相關文章（農政視野）。', 'https://www.moa.gov.tw/ws.php?id=2512822'],
    ['台灣電力公司（2025）。電價表（114年11月17日經濟部經授能字第11400334600號函同意備查），附錄二。', ''],
  ];
  const runs = [];
  refs.forEach(([t, u], i) => {
    const last = i === refs.length - 1;
    runs.push({ text: t, options: { color: K.ink, breakLine: !!u || !last } });
    if (u) runs.push({ text: u.length > 95 ? u.slice(0, 92) + '…' : u, options: { color: K.teal, fontSize: 12, hyperlink: { url: u }, breakLine: !last } });
  });
  txt(s, runs, { x: L, y: 1.5, w: CW, h: 5.45, fontSize: 16, paraSpaceAfter: 5, valign: 'top' });
  notes(s, '全體（Q&A）', 0, '本報告引用的外部數字與來源，網址可直接點開。');
}
const creditSlide = add('LIGHT', SA);
title(creditSlide, '圖片來源');
function fillCredits() { // 所有頁面建立後才填表，才能涵蓋 3B 等後面頁面的照片
  const s = creditSlide;
  const used = new Set();
  for (const sl of slides) for (const o of sl._slideObjects ?? []) if (o?.image) used.add(path.basename(o.image));
  const list = credits.filter((c0) => used.has(c0.file));
  const rows = [[{ text: '照片', options: { bold: true, color: K.muted, fill: { color: K.tint } } }, { text: '作者', options: { bold: true, color: K.muted, fill: { color: K.tint } } }, { text: '授權', options: { bold: true, color: K.muted, fill: { color: K.tint } } }, { text: '來源頁', options: { bold: true, color: K.muted, fill: { color: K.tint } } }]];
  list.forEach((c0) => rows.push([
    { text: c0.title.replace(/^File:/, '').replace(/\.(jpe?g)$/i, '').normalize('NFC'), options: /[\u3400-\u9fff]/.test(c0.title) ? {} : { fontFace: 'Segoe UI' } },
    { text: c0.author.replace(/^vi:User:/, ''), options: { fontFace: 'Segoe UI' } },
    { text: c0.license },
    { text: '連結', options: { hyperlink: { url: c0.page }, color: K.teal } },
  ]));
  s.addTable(rows, {
    x: L, y: 1.55, w: CW, colW: [5.6, 2.9, 1.8, 1.433], rowH: 0.5, fontFace: FONT, fontSize: 14, color: K.ink, valign: 'middle',
    border: { type: 'solid', pt: 0.75, color: K.line }, margin: [0.03, 0.1, 0.03, 0.1], objectName: 'photo-credits',
  });
  txt(s, '依各授權條款標示作者與授權；照片經裁切。', { x: L, y: 6.75, w: 10, h: 0.4, fontSize: 16, color: K.muted });
  notes(s, '全體（Q&A）', 0, '簡報中所有照片都來自 Wikimedia Commons，以 CC0、CC BY 或 CC BY-SA 授權釋出，依授權標示作者。');
}
{ // 3B 備用頁：不依賴未查證數字的開場
  const s = add('PHOTO', SA);
  photo(s, 'photos/shrimp-aerators.jpg', 0, 0, W, H, '養蝦池中運轉的水車');
  s.addImage({ path: A('v2/shade-cover.png'), x: 0, y: 0, w: W, h: H, objectName: 'shade', altText: '漸層遮罩' });
  txt(s, '備用 3B', { x: L, y: 0.55, w: 3, h: 0.45, fontFace: NUM, fontSize: 18, color: 'C7D3D8' });
  txt(s, '一池好幾台，一開就是一整晚', { x: L, y: 4.3, w: 11.5, h: 1.0, fontSize: 48, bold: true, color: 'FFFFFF' });
  notes(s, '海洋工程學系（備用，取代第 3 頁）', 35,
    '先講養殖戶面對的問題。增氧水車是池塘養殖主要的用電設備：馬達帶動葉輪打水，把空氣裡的氧氣打進池子。一個池子常常同時開好幾台，而且一開就是一整晚。' +
    '（如果不想在開場引用電費佔比的數字，用這頁取代第 3 頁。）');
  s._sec = 0; // 備用頁不計入總時間
}
fillCredits();

// ---------- 置中公式圖、檢查時間 ----------
for (const s of slides) {
  if (!s._centerEq) continue;
  for (const o of s._slideObjects) {
    if (o?.options?.objectName?.startsWith('eq-')) {
      const wIn = o.options.w; // 已轉 EMU 前或後都處理
      const emu = 914400;
      const w = wIn > 1000 ? wIn / emu : wIn;
      const x = (W - w) / 2;
      o.options.x = wIn > 1000 ? Math.round(x * emu) : x;
    }
  }
}
const total = slides.reduce((t, s) => t + (s._sec || 0), 0);
console.log('slides', slides.length, 'timed seconds', total);

// ---------- 輸出：去掉 ZIP 資料夾項目、加上淡入轉場 ----------
pres.writeFile({ fileName: OUT }).then(async () => {
  const JSZip = require(require.resolve('jszip', { paths: [require.resolve('pptxgenjs')] }));
  const src = await JSZip.loadAsync(fs.readFileSync(OUT));
  const dst = new JSZip();
  for (const [name, f] of Object.entries(src.files)) {
    if (f.dir) continue; // 只複製檔案；JSZip 的 remove(資料夾) 會連同底下檔案刪掉
    let buf = await f.async('nodebuffer');
    if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) {
      let x = buf.toString('utf8');
      if (!x.includes('<p:transition')) x = x.replace('</p:clrMapOvr>', '</p:clrMapOvr><p:transition spd="med"><p:fade/></p:transition>');
      buf = Buffer.from(x, 'utf8');
    }
    dst.file(name, buf, { createFolders: false });
  }
  fs.writeFileSync(OUT, await dst.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('wrote', OUT);
});
