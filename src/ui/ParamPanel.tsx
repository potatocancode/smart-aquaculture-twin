import { Sky } from '../config';
import { Settings } from '../sim/settings';
import { useStore } from './simStore';

interface SliderDef {
  key: keyof Settings;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  digits: number;
}

const SLIDERS: SliderDef[] = [
  { key: 'biomass', label: '生物量密度', unit: 'kg/m³', min: 0.1, max: 0.6, step: 0.05, digits: 2 },
  { key: 'meanTempC', label: '日均水溫', unit: '°C', min: 22, max: 32, step: 0.5, digits: 1 },
  { key: 'salinity', label: '鹽度', unit: 'ppt', min: 0, max: 35, step: 1, digits: 0 },
  { key: 'aeratorCount', label: '水車台數', unit: '台', min: 1, max: 8, step: 1, digits: 0 },
  { key: 'lambda', label: '碳排權重 λ', unit: '元/kgCO₂e', min: 0, max: 20, step: 0.1, digits: 1 },
  { key: 'threshold', label: '安全閾值', unit: 'mg/L', min: 3, max: 5, step: 0.1, digits: 1 },
  { key: 'margin', label: '安全裕度', unit: 'mg/L', min: 0, max: 1.5, step: 0.1, digits: 1 },
];

const SKIES: { v: Sky; label: string }[] = [
  { v: 'sunny', label: '晴' }, { v: 'cloudy', label: '多雲' }, { v: 'rainy', label: '陰雨' },
];

export function ParamPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const st = s.settings;
  return (
    <div className={`panel ${open ? 'open' : ''}`}>
      <div className="panel-head">
        <h3>參數設定</h3>
        <button className="btn ghost" onClick={onClose} title="P">✕</button>
      </div>
      <p className="panel-note">調整會即時套用到目前模擬。按「重設」從 00:00 重跑。</p>
      {SLIDERS.map((d) => (
        <label key={d.key} className="slider">
          <span className="slider-top">
            <span>{d.label}</span>
            <b>{(st[d.key] as number).toFixed(d.digits)} <small>{d.unit}</small></b>
          </span>
          <input
            type="range" min={d.min} max={d.max} step={d.step} value={st[d.key] as number}
            onChange={(e) => s.updateSettings({ [d.key]: Number(e.target.value) } as Partial<Settings>)}
            onPointerUp={(e) => e.currentTarget.blur()}
          />
        </label>
      ))}
      <div className="field">
        <span>雲量（自由模式）</span>
        <div className="seg">
          {SKIES.map((x) => (
            <button key={x.v} disabled={!s.scenario.free} className={`chip ${st.sky === x.v ? 'on' : ''}`}
              onClick={() => s.updateSettings({ sky: x.v })}>{x.label}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>電價季節</span>
        <div className="seg">
          <button className={`chip ${st.season === 'summer' ? 'on' : ''}`} onClick={() => s.updateSettings({ season: 'summer' })}>夏月</button>
          <button className={`chip ${st.season === 'nonSummer' ? 'on' : ''}`} onClick={() => s.updateSettings({ season: 'nonSummer' })}>非夏月</button>
        </div>
      </div>
      <div className="field">
        <span>電價時段</span>
        <div className="seg">
          <button className={`chip ${st.tariffScheme === 'new2024' ? 'on' : ''}`} onClick={() => s.updateSettings({ tariffScheme: 'new2024' })}>新制</button>
          <button className={`chip ${st.tariffScheme === 'legacy' ? 'on' : ''}`} onClick={() => s.updateSettings({ tariffScheme: 'legacy' })}>舊制</button>
        </div>
      </div>
      <button className="btn wide" onClick={() => s.resetSettings()}>恢復預設參數</button>
    </div>
  );
}
