/**
 * 產生期末書面報告 docx 與 PDF。
 *   node build-report.js
 * 目錄／圖目錄／表目錄的頁碼採兩段式：先輸出 PDF，以 pdftotext 找出每個標題與圖表標題所在頁的頁尾頁碼，
 * 再重建文件，直到頁碼穩定。目錄外層包上 Word TOC 功能變數，可在 Word 中「更新功能變數」。
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const d = require('docx');
const { unzipSync, zipSync, strFromU8, strToU8 } = require('fflate');
const N = require('./numbers.js');
const { blocks } = require('./content.js');

const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, HeadingLevel, Footer, PageNumber, NumberFormat, TabStopType, PositionalTab,
  PositionalTabAlignment, PositionalTabRelativeTo, PositionalTabLeader, BorderStyle, VerticalAlign, Tab,
  SectionType,
} = d;

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const OUT_BASE = '智慧低碳養殖_期末書面報告';
const DOCX = path.join(ROOT, `${OUT_BASE}.docx`);
const PDF = path.join(ROOT, `${OUT_BASE}.pdf`);
const PAGES = path.join(__dirname, 'toc-pages.json');
const SOFFICE = 'C:/Program Files/LibreOffice/program/soffice.exe';

const FONT = { ascii: 'Times New Roman', hAnsi: 'Times New Roman', eastAsia: '標楷體', cs: 'Times New Roman' };
const TEXT_W = 11906 - 2 * 1797; // 8312 twips
const EQ_CENTER = Math.round((TEXT_W - 1500) / 2); // 式子置中於「版心扣除式號欄」的範圍
const EQS = JSON.parse(fs.readFileSync(path.join(ASSETS, 'equations.json'), 'utf8'));

// ---------------------------------------------------------------------------
// 行內標記：_{下標}、^{上標}、*斜體*
function runs(text, o = {}) {
  const out = [];
  for (const part of String(text).split(/(_\{[^}]*\}|\^\{[^}]*\}|\*[^*]+\*)/)) {
    if (!part) continue;
    if (part.startsWith('_{')) out.push(new TextRun({ ...o, text: part.slice(2, -1), subScript: true }));
    else if (part.startsWith('^{')) out.push(new TextRun({ ...o, text: part.slice(2, -1), superScript: true }));
    else if (part.startsWith('*') && part.length > 2) out.push(new TextRun({ ...o, text: part.slice(1, -1), italics: true }));
    else out.push(new TextRun({ ...o, text: part }));
  }
  return out;
}
const plain = (t) => String(t).replace(/[_^]\{([^}]*)\}/g, '$1').replace(/\*/g, '');

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), data: b };
}

// ---------------------------------------------------------------------------
// 段落元件
const body = (text) => new Paragraph({ children: runs(text), alignment: AlignmentType.JUSTIFIED, indent: { firstLine: 480 }, spacing: { line: 360, before: 0, after: 0 } });

function figure(b) {
  const img = pngSize(path.join(ASSETS, b.file));
  const w = b.w, h = Math.round((w * img.h) / img.w);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 180, after: 60, line: 240 }, children: [new ImageRun({ type: 'png', data: img.data, transformation: { width: w, height: h }, altText: { title: plain(b.cap), description: plain(b.cap), name: b.file } })] }),
    new Paragraph({ style: 'FigCaption', children: runs(b.cap) }),
  ];
}

function equation(b) {
  const e = EQS[b.id];
  const img = pngSize(path.join(ASSETS, `${b.id}.png`));
  const s = Math.min(0.27, 335 / e.w); // pt / css px（最寬式子 335 pt，留出右側式號空間）
  const w = Math.round(((e.w * s) * 4) / 3), h = Math.round(((e.h * s) * 4) / 3);
  return new Paragraph({
    tabStops: [{ type: TabStopType.CENTER, position: EQ_CENTER }, { type: TabStopType.RIGHT, position: TEXT_W }],
    spacing: { before: 120, after: 120, line: 240 },
    children: [
      new TextRun({ children: [new Tab()] }),
      new ImageRun({ type: 'png', data: img.data, transformation: { width: w, height: h }, altText: { title: `式 ${b.no}`, description: `式 ${b.no}`, name: b.id } }),
      new TextRun({ children: [new Tab(), `（式 ${b.no}）`] }),
    ],
  });
}

const BORDER = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };
const AL = { l: AlignmentType.LEFT, c: AlignmentType.CENTER, r: AlignmentType.RIGHT };

function table(b) {
  const long = b.rows.length > 14;
  const cell = (txt, i, head, keep) => new TableCell({
    width: { size: b.widths[i], type: WidthType.DXA },
    borders: BORDERS,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: 'E4ECEE' } : undefined,
    children: [new Paragraph({
      alignment: head ? AlignmentType.CENTER : AL[b.align[i]],
      keepNext: keep, spacing: { line: 260, before: 0, after: 0 },
      children: runs(txt, { size: 21, bold: head }),
    })],
  });
  const rows = [
    new TableRow({ tableHeader: true, cantSplit: true, children: b.head.map((t, i) => cell(t, i, true, true)) }),
    ...b.rows.map((r, k) => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, i, false, !long && k < b.rows.length - 1)) })),
  ];
  const out = [
    new Paragraph({ style: 'TabCaption', children: runs(b.cap) }),
    new Table({ width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: b.widths, alignment: AlignmentType.CENTER, rows }),
  ];
  out.push(b.note
    ? new Paragraph({ style: 'TabNote', children: runs(b.note) })
    : new Paragraph({ spacing: { before: 0, after: 120, line: 240 }, children: [] }));
  return out;
}

// ---------------------------------------------------------------------------
// 目錄項目（含頁碼）；第一項與最後一項帶標記，稍後換成 TOC 功能變數
let PAGE = fs.existsSync(PAGES) ? JSON.parse(fs.readFileSync(PAGES, 'utf8')) : {};
const tocLine = (style, text, key, marks) => new Paragraph({
  style,
  tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W, leader: 'dot' }],
  children: [
    ...(marks.begin ? [new TextRun(marks.begin)] : []),
    ...runs(text),
    new TextRun({ children: [new Tab(), String(PAGE[key] ?? '0')] }),
    ...(marks.end ? [new TextRun('§TE§')] : []),
  ],
});
function tocList(entries, styleOf, beginMark) {
  return entries.map((e, i) => tocLine(styleOf(e), e.text, e.key, { begin: i === 0 ? beginMark : null, end: i === entries.length - 1 }));
}

// 依文件順序收集標題與圖表標題（頁碼比對用）
const marks = [];
for (const b of blocks) {
  if (['h1', 'h2', 'h3'].includes(b.t)) marks.push({ kind: b.t, text: b.text, key: `${b.t}:${b.text}` });
  else if (b.t === 'fig') marks.push({ kind: 'fig', text: b.cap, key: `fig:${b.cap}` });
  else if (b.t === 'tab') marks.push({ kind: 'tab', text: b.cap, key: `tab:${b.cap}` });
}

// ---------------------------------------------------------------------------
const S = N.sunny, M = N.monthly, mxRain = N.mixes[2];
const ABSTRACT = `養殖漁業的電費約占生產成本二至四成，而增氧水車多依固定時段運轉，未考慮天氣與時間電價。本研究建立養殖池溶氧質量平衡模型，納入光合作用產氧、呼吸耗氧、自然復氧與水車增氧，並以三項日夜行為目標校正參數；再以模型預測控制結合天氣預報、台電農漁業適用三段式時間電價與電力排碳係數，在溶氧不低於 ${N.f1(N.thr)} mg/L 的限制下，以動態規劃每 ${N.c.mpc.replanMin} 分鐘重新求解最低成本的水車排程，並以安全裕度、安全層與 Fail-safe 構成三層保護。數位孿生網站模擬結果顯示：晴天智慧排程比夜間定時節省 ${N.pct(-S.diffB)}% 電費；30 天月報（晴、多雲、陰雨比例 50/30/20）比全天全開節省 ${N.pct(M.saveA)}%、比定時節省 ${N.pct(M.saveB)}%，每月減碳約 ${N.f0(M.co2VsA)} kgCO_{2}e；陰雨天多時電費平均比定時高 ${Math.abs(mxRain.vsB)}%，但所有模擬的低溶氧時間皆為 0。本研究結果以模擬為基礎，尚待實池驗證。`;
const KEYWORDS = '溶氧、模型預測控制、時間電價、數位孿生、低碳養殖';

function build() {
  // 封面
  const C = (text, size, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: o.before ?? 0, after: o.after ?? 0, line: o.line ?? 360 }, children: runs(text, { size, bold: o.bold }) });
  const cover = [
    C('海洋永續發展科技概論', 32, { before: 800, after: 200 }),
    C('期末書面報告', 32, { after: 1200 }),
    C('智慧低碳養殖：', 40, { bold: true, after: 120, line: 480 }),
    C('結合水質預測與動態電價之增氧最佳化控制系統', 36, { bold: true, after: 1600, line: 480 }),
    C('第四組', 28, { after: 240 }),
    C('資訊工程學系　許庭耀', 28),
    C('機械工程學系　盧恩劭', 28),
    C('海洋工程學系　劉宇軒', 28, { after: 600 }),
    C('繳交日期：2026 / 12 / 16', 28),
  ];

  // 前置頁
  const heads = marks.filter((m) => ['h1', 'h2', 'h3'].includes(m.kind));
  const figs = marks.filter((m) => m.kind === 'fig');
  const tabs = marks.filter((m) => m.kind === 'tab');
  const FT = (text, brk) => new Paragraph({ style: 'FrontTitle', pageBreakBefore: brk, children: runs(text) });
  const front = [
    FT('摘　要', false),
    ...[ABSTRACT].map((t) => body(t)),
    new Paragraph({ spacing: { before: 360, line: 360 }, children: [...runs('關鍵字：', { bold: true }), ...runs(KEYWORDS)] }),
    FT('目　錄', true),
    ...tocList(heads, (e) => ({ h1: 'TOC1', h2: 'TOC2', h3: 'TOC3' }[e.kind]), '§TB1§'),
    FT('圖 目 錄', true),
    ...tocList(figs, () => 'TOFList', '§TB2§'),
    FT('表 目 錄', true),
    ...tocList(tabs, () => 'TOFList', '§TB3§'),
  ];

  // 正文
  const main = [];
  let firstH1 = true;
  for (const b of blocks) {
    switch (b.t) {
      case 'h1':
        main.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: !firstH1 && /^(參考文獻|附錄)/.test(b.text), spacing: firstH1 || /^(參考文獻|附錄)/.test(b.text) ? undefined : { before: 600 }, children: runs(b.text) }));
        firstH1 = false; break;
      case 'h2': main.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: runs(b.text) })); break;
      case 'h3': main.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: runs(b.text) })); break;
      case 'p': main.push(body(b.text)); break;
      case 'fig': main.push(...figure(b)); break;
      case 'tab': main.push(...table(b)); break;
      case 'eq': main.push(equation(b)); break;
      case 'ref': main.push(new Paragraph({ style: 'Ref', children: runs(b.text) })); break;
      default: throw new Error(b.t);
    }
  }

  const page = { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1797, right: 1797, footer: 720, header: 720 } };
  const footer = () => ({ default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })] })] }) });

  const hd = (size, o = {}) => ({ run: { font: FONT, size, bold: true, color: '000000' }, paragraph: { keepNext: true, keepLines: true, alignment: o.align, spacing: { before: o.before, after: o.after, line: 360 } } });
  return new Document({
    creator: '第四組', title: '智慧低碳養殖：結合水質預測與動態電價之增氧最佳化控制系統',
    styles: {
      default: {
        document: { run: { font: FONT, size: 24 }, paragraph: { spacing: { line: 360 } } },
        heading1: hd(32, { align: AlignmentType.CENTER, before: 0, after: 360 }),
        heading2: hd(28, { before: 240, after: 120 }),
        heading3: hd(24, { before: 120, after: 60 }),
      },
      paragraphStyles: [
        { id: 'FigCaption', name: 'FigCaption', basedOn: 'Normal', run: { font: FONT, size: 22 }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 60, after: 240, line: 300 } } },
        { id: 'TabCaption', name: 'TabCaption', basedOn: 'Normal', run: { font: FONT, size: 22 }, paragraph: { alignment: AlignmentType.CENTER, keepNext: true, keepLines: true, spacing: { before: 240, after: 100, line: 300 } } },
        { id: 'TabNote', name: 'TabNote', basedOn: 'Normal', run: { font: FONT, size: 20 }, paragraph: { spacing: { before: 60, after: 200, line: 260 } } },
        { id: 'FrontTitle', name: 'FrontTitle', basedOn: 'Normal', run: { font: FONT, size: 32, bold: true }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 0, after: 360, line: 360 } } },
        { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', run: { font: FONT, size: 24 }, paragraph: { spacing: { before: 60, after: 0, line: 340 } } },
        { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', run: { font: FONT, size: 24 }, paragraph: { indent: { left: 480 }, spacing: { before: 0, after: 0, line: 340 } } },
        { id: 'TOC3', name: 'toc 3', basedOn: 'Normal', run: { font: FONT, size: 24 }, paragraph: { indent: { left: 960 }, spacing: { before: 0, after: 0, line: 340 } } },
        { id: 'TOFList', name: 'table of figures', basedOn: 'Normal', run: { font: FONT, size: 24 }, paragraph: { spacing: { before: 0, after: 0, line: 360 } } },
        { id: 'Ref', name: 'Ref', basedOn: 'Normal', run: { font: FONT, size: 24 }, paragraph: { indent: { left: 480, hanging: 480 }, spacing: { before: 0, after: 120, line: 360 } } },
      ],
    },
    sections: [
      { properties: { page }, children: cover },
      { properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } }, type: SectionType.NEXT_PAGE }, footers: footer(), children: front },
      { properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } }, type: SectionType.NEXT_PAGE }, footers: footer(), children: main },
    ],
  });
}

// ---------------------------------------------------------------------------
const FIELD = {
  '§TB1§': 'TOC \\o "1-3" \\h \\z \\u',
  '§TB2§': 'TOC \\h \\z \\t "FigCaption,1"',
  '§TB3§': 'TOC \\h \\z \\t "TabCaption,1"',
};
const runRe = (m) => new RegExp(`<w:r>(?:(?!<w:r>).)*?${m}</w:t></w:r>`, 'g');

async function writeDocx() {
  const buf = await Packer.toBuffer(build());
  const files = unzipSync(new Uint8Array(buf));
  let xml = strFromU8(files['word/document.xml']);
  for (const [m, instr] of Object.entries(FIELD)) {
    const re = runRe(m);
    if ((xml.match(re) || []).length !== 1) throw new Error(`marker ${m}`);
    xml = xml.replace(re, `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>`);
  }
  const reE = runRe('§TE§');
  if ((xml.match(reE) || []).length !== 3) throw new Error('end markers');
  xml = xml.replace(reE, '<w:r><w:fldChar w:fldCharType="end"/></w:r>');
  files['word/document.xml'] = strToU8(xml);
  for (const name of Object.keys(files)) if (name.endsWith('/')) delete files[name];
  fs.writeFileSync(DOCX, Buffer.from(zipSync(files, { level: 6 })));
}

function toPdf() {
  execFileSync(SOFFICE, ['--headless', '--convert-to', 'pdf', '--outdir', ROOT, DOCX], { stdio: 'ignore' });
}

const norm = (s) => plain(s).replace(/[\s\u3000]/g, '');
function readPages() {
  const txt = execFileSync('pdftotext', ['-enc', 'UTF-8', '-layout', PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const pages = txt.split('\f').filter((p, i, a) => i < a.length - 1 || p.trim());
  return pages.map((p) => {
    const lines = p.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    return { label: lines[lines.length - 1] ?? '', lines: lines.map(norm) };
  });
}

function locate() {
  const pages = readPages();
  const firstBody = pages.findIndex((p, i) => /^\d+$/.test(p.label) && i > 0 && /^[ivxlc]+$/.test(pages[i - 1].label));
  if (firstBody < 0) throw new Error('body start not found');
  const found = {};
  let pi = firstBody;
  for (const m of marks) {
    const key = norm(m.text).slice(0, 14);
    let k = pi;
    while (k < pages.length && !pages[k].lines.some((l) => (m.kind === 'fig' || m.kind === 'tab' ? l.includes(key) : l.startsWith(key)))) k++;
    if (k >= pages.length) throw new Error(`not found: ${m.text}`);
    found[m.key] = pages[k].label;
    pi = k;
  }
  return { found, pages, firstBody };
}

(async () => {
  for (let pass = 1; pass <= 4; pass++) {
    await writeDocx();
    toPdf();
    const { found, pages, firstBody } = locate();
    const same = marks.every((m) => String(PAGE[m.key]) === String(found[m.key]));
    PAGE = found;
    fs.writeFileSync(PAGES, JSON.stringify(found, null, 1));
    const bodyPages = pages.length - firstBody;
    const refIdx = marks.findIndex((m) => m.text === '參考文獻');
    console.log(`pass ${pass}: total ${pages.length} pages, front ${firstBody - 1}, body+back ${bodyPages}, refs start p.${found[marks[refIdx].key]}, stable=${same}`);
    if (same) break;
  }
})().catch((e) => { console.error(e); process.exit(1); });
