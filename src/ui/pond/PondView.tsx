import { useEffect, useRef } from 'react';
import { StrategyId, STRATEGY_LABEL } from '../../sim/engine';
import { actualLight } from '../../sim/weather';
import { store, useStore } from '../simStore';
import { PondRenderer } from './pondRenderer';

interface Props {
  id: StrategyId;
  subtitle: string;
}

export function PondView({ id, subtitle }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const s = useStore();
  const run = s.sim.runs[id];
  const isSmart = id === 'C';
  const mode = s.sim.smartMode;
  const takeover = isSmart && mode === 'failsafe';
  const safety = isSmart && mode === 'safety';

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const r = new PondRenderer(ctx);
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      r.resize(width, height);
    });
    ro.observe(canvas);
    const off = store.onFrame((dt) => {
      const sim = store.sim;
      const rr = sim.runs[id];
      const m = Math.min(sim.minute, sim.totalMin - 1);
      const cl = sim.cloudNow();
      r.draw({
        dO: rr.do, nOn: rr.n, nTotal: sim.settings.aeratorCount,
        minute: m % 1440, cloud: cl.actual, light: actualLight(sim.weather, m),
        alert: id === 'C' && sim.smartMode === 'failsafe',
      }, dt);
    });
    return () => {
      off();
      ro.disconnect();
    };
  }, [id]);

  const doClass = run.do < 3 ? 'crit' : run.do < s.settings.threshold ? 'warn' : 'good';

  return (
    <div className={`pond pond-${id}`}>
      <canvas ref={canvasRef} className="pond-canvas" />
      <div className="pond-head">
        <div>
          <div className="pond-title"><span className={`dot dot-${id}`} />{STRATEGY_LABEL[id]}</div>
          <div className="pond-sub">{subtitle}</div>
        </div>
      </div>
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
      {takeover && <div className="takeover">⚠ 硬體自動接管中<small>控制訊號中斷・水車強制全開</small></div>}
      {safety && <div className="takeover safety">⚠ 安全層介入<small>DO 接近閾值・強制全開</small></div>}
      {run.do < 3 && <div className="distress">白蝦浮頭！</div>}
    </div>
  );
}
