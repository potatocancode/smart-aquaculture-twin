import { useEffect, useRef } from 'react';
import { SIM } from '../../config';
import { StrategyId, STRATEGY_LABEL } from '../../sim/engine';
import { actualLight } from '../../sim/weather';
import { store, useStore } from '../simStore';
import { PondRenderer } from './pondRenderer';

const SUBTITLE: Record<StrategyId, string> = {
  A: '24 小時全開（現況）',
  B: '18:00–09:00 定時全開',
  C: 'MPC 預測排程 + 安全層',
};

/** 左池可切換顯示「傳統全開 / 固定定時」；右池固定為智慧排程 */
export function PondView({ side }: { side: 'left' | 'right' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const s = useStore();
  const id: StrategyId = side === 'right' ? 'C' : s.leftPond;
  const idRef = useRef(id);
  idRef.current = id;
  const run = s.sim.runs[id];
  const isSmart = id === 'C';
  const mode = s.sim.smartMode;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const r = new PondRenderer(ctx);
    const resize = () => {
      // 邏輯尺寸用版面尺寸（不受投影舞台縮放影響），點陣尺寸用實際螢幕像素
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      const k = canvas.width / Math.max(1, w);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      r.resize(w, h);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener('resize', resize);
    const off = store.onFrame((dt) => {
      const sim = store.sim;
      const rr = sim.runs[idRef.current];
      const m = Math.min(sim.minute, sim.totalMin - 1);
      const cl = sim.cloudNow();
      r.draw({
        dO: rr.do, nOn: rr.n, nTotal: sim.settings.aeratorCount,
        minute: m % 1440, cloud: cl.actual, light: actualLight(sim.weather, m),
        alert: idRef.current === 'C' && sim.smartMode === 'failsafe',
        threshold: sim.settings.threshold,
      }, dt);
    });
    return () => {
      off();
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  const doClass = run.do < SIM.shrimpDistressDO ? 'crit' : run.do < s.settings.threshold ? 'warn' : 'good';

  return (
    <div className={`pond pond-${id}`}>
      <canvas ref={canvasRef} className="pond-canvas" />
      <div className="pond-head">
        <div className="pond-title"><span className={`dot dot-${id}`} />{STRATEGY_LABEL[id]}</div>
        <div className="pond-sub">{SUBTITLE[id]}</div>
      </div>
      {side === 'left' && (
        <div className="pond-switch" role="group" aria-label="左池顯示的策略">
          {(['A', 'B'] as const).map((x) => (
            <button key={x} className={s.leftPond === x ? 'on' : ''} aria-pressed={s.leftPond === x}
              onClick={(e) => { s.setLeftPond(x); e.currentTarget.blur(); }}>
              {STRATEGY_LABEL[x]}
            </button>
          ))}
        </div>
      )}
      <div className="pond-stats">
        <div className={`pond-do ${doClass}`}>
          <span className="v">{run.do.toFixed(2)}</span><span className="u">mg/L</span>
        </div>
        <div className="pond-n">
          水車 <b>{run.n}</b> / {s.settings.aeratorCount} 台運轉
        </div>
        {isSmart && (
          <div className={`mode-badge mode-${mode}`}>
            {mode === 'mpc' ? 'MPC 智慧排程' : mode === 'safety' ? '安全層：強制全開' : '硬體接管'}
          </div>
        )}
      </div>
      {isSmart && mode === 'safety' && <div className="takeover safety">⚠ 安全層介入<small>DO 接近閾值・強制全開</small></div>}
      {run.do < SIM.shrimpDistressDO
        ? <div className="distress">白蝦浮頭！</div>
        : run.do < s.settings.threshold && <div className="distress stress">白蝦緊迫</div>}
    </div>
  );
}
