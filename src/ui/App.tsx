import { useEffect, useState } from 'react';
import { SCENARIOS } from '../sim/scenarios';
import { fmtTime } from '../sim/events';
import { SKY_LABEL, skyOf } from '../sim/weather';
import { TIER_LABEL } from '../config';
import { tierAt } from '../sim/tariff';
import { SimCharts } from './charts/SimCharts';
import { Controls } from './Controls';
import { Dashboard } from './Dashboard';
import { EventLog, Toasts } from './EventLog';
import { ParamPanel } from './ParamPanel';
import { PondView } from './pond/PondView';
import { EsgReport } from './pages/EsgReport';
import { ModelDocs } from './pages/ModelDocs';
import { store, useStore } from './simStore';

type Tab = 'sim' | 'esg' | 'docs';
const TABS: { id: Tab; label: string }[] = [
  { id: 'sim', label: '即時模擬' },
  { id: 'esg', label: 'ESG 報表' },
  { id: 'docs', label: '模型說明' },
];

function useHotkeys(tab: Tab, setPanel: (f: (x: boolean) => boolean) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === 'f' || k === 'F') {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
        return;
      }
      if (k === 'h' || k === 'H' || k === '?') return store.toggleHint();
      if (tab !== 'sim') return;
      if (k === ' ') {
        e.preventDefault();
        (el as HTMLButtonElement | null)?.blur?.();
        store.togglePlay();
      } else if (k === 'r' || k === 'R') {
        store.setPlaying(false);
        store.reset();
      } else if (k === 'ArrowRight') {
        e.preventDefault();
        store.setSpeedIdx(store.speedIdx + 1);
      } else if (k === 'ArrowLeft') {
        e.preventDefault();
        store.setSpeedIdx(store.speedIdx - 1);
      } else if (k === 'p' || k === 'P') {
        setPanel((x) => !x);
      } else {
        const sc = SCENARIOS.find((x) => x.key === k);
        if (sc) store.setScenario(sc.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, setPanel]);
}

function StatusBar() {
  const s = useStore();
  const sim = s.sim;
  const m = Math.min(sim.minute, sim.totalMin);
  const cl = sim.cloudNow();
  const tier = tierAt(m, s.settings.season, s.settings.tariffScheme);
  const h = m / 60;
  const isDay = h >= 6 && h < 18;
  return (
    <div className="status">
      <div className="clock">{sim.done ? '24:00' : fmtTime(m)}</div>
      <div className={`stat tier-${tier}`}>
        <span>電價</span><b>{TIER_LABEL[tier]}</b><small>{sim.rates[m % 1440].toFixed(2)} 元/度</small>
      </div>
      <div className="stat">
        <span>實際天氣</span><b>{isDay ? SKY_LABEL[skyOf(cl.actual)] : '夜間'}</b>
        <small>預報 {SKY_LABEL[skyOf(cl.forecast)]}</small>
      </div>
      <div className="stat">
        <span>水溫</span><b>{sim.tempAt(m).toFixed(1)}°C</b>
      </div>
      <div className="stat">
        <span>情境</span><b>{s.scenario.key}. {s.scenario.name}</b>
      </div>
      <div className="stat">
        <span>倍速</span><b>{s.speed}x</b>
      </div>
    </div>
  );
}

function SimPage({ panel, setPanel }: { panel: boolean; setPanel: (f: (x: boolean) => boolean) => void }) {
  return (
    <div className="sim-page">
      <div className="ponds">
        <PondView id="A" subtitle="24 小時全開（現況）" />
        <PondView id="C" subtitle="MPC 預測排程 + 安全層" />
      </div>
      <SimCharts />
      <Dashboard />
      <div className="bottom">
        <Controls />
        <EventLog />
      </div>
      <button className="panel-toggle" onClick={() => setPanel((x) => !x)} title="P">⚙ 參數</button>
      <ParamPanel open={panel} onClose={() => setPanel(() => false)} />
      <Toasts />
    </div>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>('sim');
  const [panel, setPanel] = useState(false);
  useHotkeys(tab, setPanel);
  useEffect(() => store.start(), []);
  useEffect(() => {
    if (tab !== 'sim') store.setPlaying(false);
  }, [tab]);
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div>
            <h1>智慧低碳養殖・數位孿生養殖池</h1>
            <p>水質預測 × 時間電價｜增氧機最佳化排程</p>
          </div>
        </div>
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={(e) => { setTab(t.id); e.currentTarget.blur(); }}>{t.label}</button>
          ))}
        </nav>
        {tab === 'sim' && <StatusBar />}
      </header>
      <main>
        {tab === 'sim' && <SimPage panel={panel} setPanel={setPanel} />}
        {tab === 'esg' && <EsgReport />}
        {tab === 'docs' && <ModelDocs />}
      </main>
    </div>
  );
}
