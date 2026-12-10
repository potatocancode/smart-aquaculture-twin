import { SIM } from '../config';
import { SCENARIOS, ScenarioId } from '../sim/scenarios';
import { fmtTime } from '../sim/events';
import { useStore } from './simStore';

export function Controls() {
  const s = useStore();
  const sim = s.sim;
  const progress = sim.minute / sim.totalMin;
  return (
    <div className="controls">
      <div className="ctl-row">
        <button className="btn-play" onClick={() => s.togglePlay()} title="空白鍵">
          {s.playing ? '❚❚ 暫停' : sim.done ? '↻ 重播' : '▶ 播放'}
        </button>
        <button className="btn" onClick={() => { s.setPlaying(false); s.reset(); }} title="R">↺ 重設</button>
        <div className="speeds" title="← / →">
          {SIM.speeds.map((sp, i) => (
            <button key={sp} className={`chip ${i === s.speedIdx ? 'on' : ''}`} onClick={() => s.setSpeedIdx(i)}>{sp}x</button>
          ))}
        </div>
      </div>
      <div className="timeline">
        <div className="timeline-fill" style={{ width: `${progress * 100}%` }} />
        <span className="timeline-time">{sim.done ? '24:00' : fmtTime(sim.minute)}</span>
      </div>
      <div className="ctl-row">
        <label className="scenario">
          <span>情境</span>
          <select value={s.scenarioId} onChange={(e) => { s.setScenario(e.target.value as ScenarioId); e.currentTarget.blur(); }}>
            {SCENARIOS.map((x) => <option key={x.id} value={x.id}>{x.key}. {x.name}</option>)}
          </select>
        </label>
        {s.scenario.free && (
          <button className={`btn ${sim.manualOutage ? 'danger' : ''}`} onClick={() => s.toggleOutage()}>
            {sim.manualOutage ? '恢復網路' : '模擬斷網'}
          </button>
        )}
      </div>
      <p className="scenario-desc">{s.scenario.description}</p>
    </div>
  );
}
