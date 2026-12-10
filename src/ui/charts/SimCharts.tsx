import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { TARIFF_PERIODS, TIER_LABEL } from '../../config';
import { Toasts } from '../EventLog';
import { store } from '../simStore';
import { COLORS, FONT, MONO } from '../theme';

const X = Float64Array.from({ length: 1441 }, (_, i) => i / 60);
const hourFmt = (_u: uPlot, vals: number[]) => vals.map((v) => `${String(Math.round(v)).padStart(2, '0')}:00`);

/** 背景電價色帶 */
function drawTariff(u: uPlot, labels: boolean) {
  const { season, tariffScheme } = store.settings;
  const ctx = u.ctx;
  const { top, height } = u.bbox;
  ctx.save();
  for (const p of TARIFF_PERIODS[tariffScheme][season]) {
    const x0 = u.valToPos(p.start, 'x', true);
    const x1 = u.valToPos(p.end, 'x', true);
    ctx.fillStyle = COLORS.tier[p.tier];
    ctx.fillRect(x0, top, x1 - x0, height);
    if (labels && x1 - x0 > 60) {
      ctx.fillStyle = COLORS.tierText[p.tier];
      ctx.font = `700 ${Math.round(14 * devicePixelRatio)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(TIER_LABEL[p.tier], (x0 + x1) / 2, top + 18 * devicePixelRatio);
    }
  }
  ctx.restore();
}

/** 智慧模式控制來源色帶：硬體接管（紅）、安全層（琥珀） */
function drawModeBands(u: uPlot) {
  const sim = store.sim;
  const ms = sim.modeSeries;
  const end = Math.min(sim.minute, ms.length);
  const ctx = u.ctx;
  const { top, height } = u.bbox;
  ctx.save();
  let i = 0;
  while (i < end) {
    const code = ms[i];
    if (code === 0) { i++; continue; }
    let j = i;
    while (j < end && ms[j] === code) j++;
    const x0 = u.valToPos(i / 60, 'x', true), x1 = u.valToPos(j / 60, 'x', true);
    ctx.fillStyle = code === 2 ? 'rgba(255,90,110,0.38)' : 'rgba(255,194,77,0.28)';
    ctx.fillRect(x0, top, Math.max(1, x1 - x0), height);
    if (code === 2 && x1 - x0 > 40 * devicePixelRatio) {
      ctx.fillStyle = '#ffd6dc';
      ctx.font = `700 ${Math.round(13 * devicePixelRatio)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('硬體接管', (x0 + x1) / 2, top + 14 * devicePixelRatio);
    }
    i = j;
  }
  ctx.restore();
}

/**
 * 脫氣註記：下午傳統全開 DO 低於智慧排程最多的時刻，標示「水車把過飽和的氧打出水面」
 */
function drawDegasNote(u: uPlot) {
  const sim = store.sim;
  const a = sim.runs.A.doSeries, c = sim.runs.C.doSeries;
  const last = Math.min(sim.minute, 18 * 60);
  let best = 0.3, at = -1;
  for (let m = 12 * 60; m <= last; m++) {
    const gap = c[m] - a[m];
    if (gap > best) { best = gap; at = m; }
  }
  if (at < 0) return;
  const dpr = devicePixelRatio;
  const ctx = u.ctx;
  const x = u.valToPos(at / 60, 'x', true);
  const yA = u.valToPos(a[at], 'y', true), yC = u.valToPos(c[at], 'y', true);
  ctx.save();
  ctx.strokeStyle = 'rgba(233,245,241,0.85)';
  ctx.lineWidth = 1.5 * dpr;
  ctx.setLineDash([3 * dpr, 3 * dpr]);
  ctx.beginPath(); ctx.moveTo(x, yC); ctx.lineTo(x, yA); ctx.stroke();
  ctx.setLineDash([]);
  const lines = ['DO 過飽和時水車會把氧氣打出水面（脫氣），', '全開反而讓 DO 較低'];
  ctx.font = `500 ${Math.round(14 * dpr)}px ${FONT}`;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16 * dpr;
  const h = 44 * dpr;
  // 框放在指示線左側，且避開圖表右上角的提示卡（寬約 560 px）
  const toastLeft = u.bbox.left + u.bbox.width - 560 * dpr;
  let bx = Math.min(x - w - 16 * dpr, toastLeft - w - 8 * dpr);
  bx = Math.max(u.bbox.left + 4 * dpr, bx);
  const by = Math.min(yA + 14 * dpr, u.bbox.top + u.bbox.height - h - 4 * dpr);
  // 指引線：從框的右緣連到 A、C 之間
  ctx.beginPath();
  ctx.moveTo(bx + w, by + h / 2);
  ctx.lineTo(x, (yA + yC) / 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(8,23,25,0.9)';
  ctx.fillRect(bx, by, w, h);
  ctx.fillStyle = COLORS.A;
  ctx.fillRect(bx, by, 3 * dpr, h);
  ctx.fillStyle = '#e9f5f1';
  ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, bx + 10 * dpr, by + (17 + i * 19) * dpr));
  ctx.restore();
}

/** 目前時刻游標 */
function drawNow(u: uPlot) {
  const m = store.sim.minute;
  const x = u.valToPos(m / 60, 'x', true);
  const ctx = u.ctx;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5 * devicePixelRatio;
  ctx.beginPath();
  ctx.moveTo(x, u.bbox.top);
  ctx.lineTo(x, u.bbox.top + u.bbox.height);
  ctx.stroke();
  ctx.restore();
}

function axes(yLabel: string, size = 17): uPlot.Axis[] {
  const font = `${size}px ${MONO}`;
  return [
    { stroke: COLORS.axis, grid: { stroke: COLORS.grid }, ticks: { stroke: COLORS.grid }, values: hourFmt, incrs: [2, 3, 6], font, size: 36 },
    { stroke: COLORS.axis, grid: { stroke: COLORS.grid }, ticks: { stroke: COLORS.grid }, font, size: 52, label: yLabel, labelFont: `600 ${size}px ${FONT}`, labelSize: 22 },
  ];
}

function useSize(ref: React.RefObject<HTMLDivElement | null>, cb: (w: number, h: number) => void) {
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => cb(el.clientWidth, el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

export function SimCharts() {
  const mainRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const plots = useRef<{ main?: uPlot; sub?: uPlot }>({});

  useEffect(() => {
    const len = 1441;
    const A = new Array<number | null>(len).fill(null);
    const B = new Array<number | null>(len).fill(null);
    const C = new Array<number | null>(len).fill(null);
    const pred = new Array<number | null>(len).fill(null);
    const thr = new Array<number | null>(len).fill(null);
    const bLow = new Array<number | null>(len).fill(null);
    const nAct = new Array<number | null>(len).fill(null);
    const nPlan = new Array<number | null>(len).fill(null);

    const sync = uPlot.sync('sim');
    const cursor: uPlot.Cursor = {
      sync: { key: sync.key }, points: { size: 8 }, drag: { x: false, y: false },
      // 投影舞台縮放時，滑鼠座標要換回版面座標
      move: (_u, left, top) => [left / store.stageScale, top / store.stageScale],
    };

    const main = new uPlot({
      width: mainRef.current!.clientWidth, height: mainRef.current!.clientHeight,
      legend: { show: false }, cursor,
      scales: { x: { time: false, range: [0, 24] }, y: { range: (_u, _min, max) => [0, Math.max(13, Math.ceil((max || 0) + 1))] } },
      axes: axes('DO (mg/L)'),
      series: [
        {},
        { label: 'A', stroke: COLORS.A, width: 2.5 },
        { label: 'B', stroke: COLORS.B, width: 2.5 },
        { label: 'C', stroke: COLORS.C, width: 3.5 },
        { label: '預測', stroke: COLORS.C, width: 2, dash: [6, 6], alpha: 0.6 },
        { label: '閾值', stroke: COLORS.threshold, width: 2, dash: [10, 6] },
        { label: 'B 低於閾值', stroke: COLORS.threshold, width: 4 },
      ],
      hooks: { drawClear: [(u) => drawTariff(u, true)], draw: [drawDegasNote, drawNow] },
    }, [X as unknown as number[], A, B, C, pred, thr, bLow], mainRef.current!);

    const sub = new uPlot({
      width: subRef.current!.clientWidth, height: subRef.current!.clientHeight,
      legend: { show: false }, cursor,
      scales: { x: { time: false, range: [0, 24] }, y: { range: () => [0, store.settings.aeratorCount + 0.5] } },
      axes: [
        { ...axes('')[0] },
        { ...axes('台數', 15)[1], space: 14, incrs: [1, 2], values: (_u, v) => v.map((x) => (Number.isInteger(x) ? String(x) : '')) },
      ],
      series: [
        {},
        { label: '智慧排程台數', stroke: COLORS.C, width: 2.5, fill: 'rgba(95,240,194,0.16)', paths: uPlot.paths.stepped!({ align: 1 }) },
        { label: '計畫台數', stroke: 'rgba(95,240,194,0.7)', width: 2, dash: [5, 5], paths: uPlot.paths.stepped!({ align: 1 }) },
      ],
      hooks: { drawClear: [(u) => drawTariff(u, false), drawModeBands], draw: [drawNow] },
    }, [X as unknown as number[], nAct, nPlan], subRef.current!);
    plots.current = { main, sub };

    let lastEpoch = -1;
    let lastMinute = -1;
    let acc = 0;
    const update = () => {
      const sim = store.sim;
      const m = sim.minute;
      if (store.epoch !== lastEpoch) {
        lastEpoch = store.epoch;
        lastMinute = -1;
        A.fill(null); B.fill(null); C.fill(null); nAct.fill(null); bLow.fill(null);
      }
      const thrV = sim.settings.threshold;
      for (let i = 0; i < len; i++) thr[i] = thrV;
      const from = Math.max(0, lastMinute);
      for (let i = from; i <= m && i < len; i++) {
        A[i] = sim.runs.A.doSeries[i];
        B[i] = sim.runs.B.doSeries[i];
        // B 低於閾值的區段（含前後一點，讓紅線與藍紫線接續）
        if (B[i]! < thrV) {
          bLow[i] = B[i];
          if (i > 0 && bLow[i - 1] === null) bLow[i - 1] = B[i - 1];
        } else if (i > 0 && bLow[i - 1] !== null && B[i - 1]! < thrV) {
          bLow[i] = B[i];
        }
        C[i] = sim.runs.C.doSeries[i];
        if (i < 1440) nAct[i] = sim.runs.C.nSeries[i];
      }
      if (m < 1440) nAct[m] = sim.runs.C.n;
      lastMinute = m;
      // 預測線與計畫台數
      const plan = sim.smart.plan;
      if (plan) {
        pred.fill(null);
        nPlan.fill(null);
        const st = sim.smart.planStart;
        if (sim.smartMode !== 'failsafe') {
          for (let j = 0; j < plan.predicted.length; j++) {
            const i = st + j;
            if (i >= m && i < len) pred[i] = plan.predicted[j];
          }
          for (let k = 0; k < plan.slots.length; k++) {
            for (let j = 0; j < 15; j++) {
              const i = st + k * 15 + j;
              if (i >= m && i < len) nPlan[i] = plan.slots[k];
            }
          }
          if (m + 360 < len) nPlan[Math.min(len - 1, st + plan.slots.length * 15)] = plan.slots[plan.slots.length - 1];
        }
      }
      main.setData([X as unknown as number[], A, B, C, pred, thr, bLow], false);
      main.redraw(false);
      sub.setData([X as unknown as number[], nAct, nPlan], false);
      sub.redraw(false);
    };
    update();
    const off = store.onFrame((dt) => {
      acc += dt;
      if (acc < 0.066) return; // ~15 Hz
      acc = 0;
      update();
    });
    return () => {
      off();
      main.destroy();
      sub.destroy();
    };
  }, []);

  useSize(mainRef, (w, h) => plots.current.main?.setSize({ width: w, height: h }));
  useSize(subRef, (w, h) => plots.current.sub?.setSize({ width: w, height: h }));

  return (
    <div className="charts">
      <div className="chart-head">
        <h3>溶氧 DO 曲線</h3>
        <div className="legend">
          <span><i style={{ background: COLORS.A }} />A 傳統全開</span>
          <span><i style={{ background: COLORS.B }} />B 固定定時</span>
          <span><i style={{ background: COLORS.C }} />C 智慧排程</span>
          <span><i className="dash" style={{ borderColor: COLORS.C }} />C 控制器 6 小時預測</span>
          <span><i className="dash" style={{ borderColor: COLORS.threshold }} />安全閾值</span>
          <span><i style={{ background: COLORS.threshold }} />B 低於閾值</span>
        </div>
      </div>
      <div ref={mainRef} className="chart-main" />
      <Toasts />
      <div className="chart-head sub">
        <h3>智慧排程水車台數</h3>
        <div className="legend">
          <span><i style={{ background: COLORS.C }} />實際運轉</span>
          <span><i className="dash" style={{ borderColor: COLORS.C }} />目前計畫（6 小時）</span>
          <span><i className="band" style={{ background: 'rgba(255,90,110,0.6)' }} />硬體接管</span>
          <span><i className="band" style={{ background: 'rgba(255,194,77,0.5)' }} />安全層</span>
        </div>
      </div>
      <div ref={subRef} className="chart-sub" />
    </div>
  );
}
