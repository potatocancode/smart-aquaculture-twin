import { STRATEGY_IDS, STRATEGY_LABEL } from '../sim/engine';
import { AnimatedNumber } from './AnimatedNumber';
import { useStore } from './simStore';

const ROWS: { key: 'cost' | 'kWh' | 'co2' | 'minDO' | 'belowMin'; label: string; unit: string; digits: number }[] = [
  { key: 'cost', label: '累計電費', unit: '元', digits: 0 },
  { key: 'kWh', label: '用電量', unit: 'kWh', digits: 1 },
  { key: 'co2', label: '碳排', unit: 'kgCO₂e', digits: 1 },
  { key: 'minDO', label: '最低 DO', unit: 'mg/L', digits: 2 },
  { key: 'belowMin', label: '低於閾值', unit: '分鐘', digits: 0 },
];

export function Dashboard() {
  const s = useStore();
  const sim = s.sim;
  const sv = sim.savings();
  const best = (key: (typeof ROWS)[number]['key']) => {
    const vals = STRATEGY_IDS.map((id) => sim.runs[id][key]);
    return key === 'minDO' ? Math.max(...vals) : Math.min(...vals);
  };
  return (
    <aside className="dash">
      <div className="saving">
        <div className="saving-top">
          <div className="saving-value">
            <AnimatedNumber value={sv.cost * 100} digits={1} /><span>%</span>
          </div>
          <div className="saving-label">智慧排程比傳統全開<br />省下的電費</div>
        </div>
        <div className="cost-bars" aria-label="三種策略累計電費比較">
          {STRATEGY_IDS.map((id) => {
            const max = Math.max(1, sim.runs.A.cost, sim.runs.B.cost, sim.runs.C.cost);
            return (
              <div key={id} className={`cost-bar bar-${id}`}>
                <span className="cost-name">{STRATEGY_LABEL[id]}</span>
                <span className="cost-track"><span style={{ width: `${(sim.runs[id].cost / max) * 100}%` }} /></span>
                <span className="cost-num"><AnimatedNumber value={sim.runs[id].cost} digits={0} /> 元</span>
              </div>
            );
          })}
        </div>
        <div className="saving-sub">
          <span>用電 <b>−<AnimatedNumber value={sv.kWh * 100} digits={1} />%</b></span>
          <span>碳排 <b>−<AnimatedNumber value={sv.co2 * 100} digits={1} />%</b></span>
          <span>省下 <b><AnimatedNumber value={sim.runs.A.cost - sim.runs.C.cost} digits={0} /></b> 元</span>
        </div>
      </div>
      <table className="metrics">
        <thead>
          <tr>
            <th />
            {STRATEGY_IDS.map((id) => (
              <th key={id} className={`col-${id}`}><span className={`dot dot-${id}`} />{STRATEGY_LABEL[id]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => {
            const b = best(r.key);
            return (
              <tr key={r.key}>
                <th>{r.label}<small>{r.unit}</small></th>
                {STRATEGY_IDS.map((id) => {
                  const v = sim.runs[id][r.key];
                  const bad = (r.key === 'belowMin' && v > 0) || (r.key === 'minDO' && v < s.settings.threshold);
                  return (
                    <td key={id} className={`${v === b && sim.minute > 0 ? 'best' : ''} ${bad ? 'bad' : ''}`}>
                      <AnimatedNumber value={v} digits={r.digits} />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {sim.smart.plan && (
        <div className="solver">
          <span>MPC 求解</span>
          <b>{sim.smart.plan.solveMs.toFixed(1)} ms</b>
          <span>視窗 6 h・每 15 分重規劃</span>
        </div>
      )}
    </aside>
  );
}
