import { useEffect, useRef, useState } from 'react';
import { esgCache, useEsg } from '../esgCache';
import { MONTHLY, Sky } from '../../config';
import { STRATEGY_IDS, STRATEGY_LABEL, StrategyId } from '../../sim/engine';
import { MonthlyInput, MonthlyResult, monthlySummary } from '../../sim/monthly';
import { SKY_LABEL } from '../../sim/weather';
import { store } from '../simStore';
import { COLORS } from '../theme';

const SKIES: Sky[] = ['sunny', 'cloudy', 'rainy'];
const SKY_ICON: Record<Sky, string> = { sunny: '☀', cloudy: '⛅', rainy: '☂' };
const SKY_DOT: Record<Sky, string> = { sunny: '#ffc94d', cloudy: '#9aa8ba', rainy: '#5b8cff' };

const inputFor = (mix: Record<Sky, number>): MonthlyInput => ({ settings: { ...store.settings }, skyMix: mix, days: MONTHLY.days });

/** 網頁載入時呼叫：在背景預先計算預設天氣比例的月報 */
export function prefetchEsg() {
  esgCache.request(inputFor({ ...MONTHLY.skyMix }));
}

export function EsgReport() {
  const esg = useEsg();
  const result = esg.result;
  const progress = esg.progress;
  const [mix, setMix] = useState<Record<Sky, number>>(() => ({ ...(esg.result?.skyMix ?? MONTHLY.skyMix) }));
  const timer = useRef(0);

  useEffect(() => {
    if (!esg.result && esg.progress === null) esg.request(inputFor(mix));
    return () => clearTimeout(timer.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const changeMix = (next: Record<Sky, number>) => {
    setMix(next);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => esg.request(inputFor(next)), 350);
  };
  const run = () => esg.request(inputFor(mix));

  const total = SKIES.reduce((a, k) => a + mix[k], 0) || 1;

  return (
    <div className="esg">
      <header className="esg-head">
        <div>
          <h2>月度節能減碳報告</h2>
          <p className="esg-sub">隨機天氣連續模擬 {MONTHLY.days} 天，三種策略面對同一組天氣</p>
        </div>
        <div className="esg-ctl">
          {SKIES.map((k) => (
            <label key={k} className="mix">
              <span>{SKY_ICON[k]} {SKY_LABEL[k]} <b>{Math.round((mix[k] / total) * 100)}%</b></span>
              <input type="range" min={0} max={1} step={0.05} value={mix[k]}
                onChange={(e) => changeMix({ ...mix, [k]: Number(e.target.value) })}
                onPointerUp={(e) => e.currentTarget.blur()} />
            </label>
          ))}
          <button className="btn-play" onClick={run} disabled={progress !== null}>
            {progress !== null ? `模擬中 ${Math.round(progress * 100)}%` : '重新模擬'}
          </button>
        </div>
      </header>
      {progress !== null && <div className="progress"><div style={{ width: `${progress * 100}%` }} /></div>}
      {result ? <Report r={result} /> : <p className="esg-wait">正在背景模擬 30 天的資料…</p>}
    </div>
  );
}

function Report({ r }: { r: MonthlyResult }) {
  const a = r.totals.A;
  const pct = (x: number, y: number) => (x > 0 ? ((x - y) / x) * 100 : 0);
  const c = r.totals.C;
  return (
    <>
      <p className="esg-summary">{monthlySummary(r)}</p>
      <div className="kpis">
        <Kpi label="節省電量" value={Math.round(a.kWh - c.kWh).toLocaleString()} unit="kWh" sub={`−${pct(a.kWh, c.kWh).toFixed(1)}%`} />
        <Kpi label="節省電費" value={Math.round(a.cost - c.cost).toLocaleString()} unit="元" sub={`−${pct(a.cost, c.cost).toFixed(1)}%`} />
        <Kpi label="減少碳排" value={Math.round(a.co2 - c.co2).toLocaleString()} unit="kgCO₂e" sub={`−${pct(a.co2, c.co2).toFixed(1)}%`} />
        <Kpi label="智慧排程缺氧風險" value={String(c.belowMin)} unit="分鐘" sub={`最低 DO ${c.minDO.toFixed(2)} mg/L`} />
      </div>
      <div className="esg-grid">
        <table className="esg-table">
          <thead>
            <tr>
              <th>策略</th><th>總用電 (kWh)</th><th>總電費 (元)</th><th>總碳排 (kgCO₂e)</th><th>電費節省</th><th>缺氧風險 (分鐘)</th>
            </tr>
          </thead>
          <tbody>
            {STRATEGY_IDS.map((id) => {
              const t = r.totals[id];
              return (
                <tr key={id} className={id === 'C' ? 'hl' : ''}>
                  <td><span className={`dot dot-${id}`} />{STRATEGY_LABEL[id]}</td>
                  <td>{Math.round(t.kWh).toLocaleString()}</td>
                  <td>{Math.round(t.cost).toLocaleString()}</td>
                  <td>{Math.round(t.co2).toLocaleString()}</td>
                  <td>{id === 'A' ? '基準' : `${pct(a.cost, t.cost).toFixed(1)}%`}</td>
                  <td className={t.belowMin > 0 ? 'bad' : ''}>{t.belowMin.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <CumulativeBars r={r} />
      </div>
      <p className="esg-foot">
        假設：池面積 0.5 公頃、水深 1.5 m、水車 {r.settings.aeratorCount} 台 × {r.settings.aeratorKW} kW；
        電價為台電農漁業適用低壓電力三段式時間電價（第 1 天為週一，週末套用週六、週日電價）；排碳係數 {r.settings.carbonFactor} kgCO₂e/kWh（經濟部能源署 114 年度公告）；
        預報命中率 80%，其餘天數預報與實際天氣不同。
      </p>
    </>
  );
}

function Kpi({ label, value, unit, sub }: { label: string; value: string; unit: string; sub: string }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}<small>{unit}</small></div>
      <div className="kpi-sub">{sub}</div>
    </div>
  );
}

/** 月累計電費長條圖（SVG，適合截圖） */
function CumulativeBars({ r }: { r: MonthlyResult }) {
  const W = 900, H = 380, padL = 70, padR = 16, padT = 36, padB = 56;
  const days = r.days.length;
  const cum: Record<StrategyId, number[]> = { A: [], B: [], C: [] };
  for (const id of STRATEGY_IDS) {
    let acc = 0;
    for (const d of r.days) cum[id].push((acc += d.daily[id].cost));
  }
  const max = Math.max(...cum.A, ...cum.B, ...cum.C) * 1.05;
  const pw = W - padL - padR, ph = H - padT - padB;
  const gw = pw / days;
  const bw = (gw * 0.82) / 3;
  const y = (v: number) => padT + ph - (v / max) * ph;
  const ticks = 5;
  const step = Math.ceil(max / ticks / 1000) * 1000 || 1;
  return (
    <figure className="bars">
      <figcaption>月累計電費（元）<span className="bars-note">下方圓點：<i style={{ background: SKY_DOT.sunny }} />晴 <i style={{ background: SKY_DOT.cloudy }} />多雲 <i style={{ background: SKY_DOT.rainy }} />陰雨　紅圈＝預報失準</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="月累計電費長條圖">
        {Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,0.08)" />
            <text x={padL - 10} y={y(v) + 5} textAnchor="end" className="tick">{v.toLocaleString()}</text>
          </g>
        ))}
        {r.days.map((d, i) => (
          <g key={d.day}>
            {STRATEGY_IDS.map((id, j) => (
              <rect key={id} x={padL + i * gw + gw * 0.09 + j * bw} y={y(cum[id][i])} width={bw - 0.5}
                height={padT + ph - y(cum[id][i])} fill={COLORS[id]} opacity={id === 'C' ? 1 : 0.75} rx={1} />
            ))}
            {(i % 5 === 4 || i === 0) && (
              <text x={padL + i * gw + gw / 2} y={H - padB + 20} textAnchor="middle" className="tick">{d.day}</text>
            )}
            <circle cx={padL + i * gw + gw / 2} cy={H - padB + 38} r={5} fill={SKY_DOT[d.sky]}>
              <title>{SKY_LABEL[d.sky]}（預報 {SKY_LABEL[d.forecastSky]}）</title>
            </circle>
            {d.sky !== d.forecastSky && <circle cx={padL + i * gw + gw / 2} cy={H - padB + 38} r={8} fill="none" stroke="#ff4d5e" strokeWidth={1.5} />}
          </g>
        ))}
        {STRATEGY_IDS.map((id, j) => (
          <g key={id} transform={`translate(${padL + j * 150}, 14)`}>
            <rect width={14} height={14} y={-11} fill={COLORS[id]} rx={2} />
            <text x={20} className="leg">{STRATEGY_LABEL[id]}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}
