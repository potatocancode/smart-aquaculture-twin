import { useEffect, useState } from 'react';
import { SCENARIOS } from '../sim/scenarios';
import { fmtTime } from '../sim/events';
import { SKY_LABEL, skyOf } from '../sim/weather';
import { TIER_LABEL } from '../config';
import { tierAt } from '../sim/tariff';
import { SimCharts } from './charts/SimCharts';
import { Controls } from './Controls';
import { Dashboard } from './Dashboard';
import { EventLog } from './EventLog';
import { ParamPanel } from './ParamPanel';
import { PondView } from './pond/PondView';
import { EsgReport, prefetchEsg } from './pages/EsgReport';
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
        <PondView side="left" />
        <PondView side="right" />
        <OutageBanner />
      </div>
      <SimCharts />
      <Dashboard />
      <div className="bottom">
        <Controls />
        <EventLog />
      </div>
      <button className="panel-toggle" onClick={() => setPanel((x) => !x)} title="P">⚙ 參數</button>
      <ParamPanel open={panel} onClose={() => setPanel(() => false)} />
    </div>
  );
}

/** 斷網時橫跨兩個水池的紅色橫幅 */
function OutageBanner() {
  const s = useStore();
  if (s.sim.smartMode !== 'failsafe') return null;
  return (
    <div className="outage-banner" role="alert">
      ⚠ 網路中斷｜硬體自動接管｜水車強制全開
      <small>已接管 {s.sim.takeoverMin} 分鐘・額外電費 {Math.round(s.sim.takeoverExtraCost)} 元</small>
    </div>
  );
}

const STAGE_W = 1920;
const STAGE_H = 1080;

/** 固定 1920×1080 的投影舞台：依視窗等比例縮放並置中，四周留黑邊 */
function Stage({ children }: { children: React.ReactNode }) {
  const [box, setBox] = useState({ k: 1, x: 0, y: 0 });
  useEffect(() => {
    const fit = () => {
      const k = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
      store.stageScale = k;
      setBox({ k, x: (window.innerWidth - STAGE_W * k) / 2, y: (window.innerHeight - STAGE_H * k) / 2 });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      store.stageScale = 1;
    };
  }, []);
  return (
    <div className="stage-viewport">
      <div className="stage" style={{ transform: `translate(${box.x}px, ${box.y}px) scale(${box.k})` }}>{children}</div>
    </div>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>('sim');
  const [panel, setPanel] = useState(false);
  useHotkeys(tab, setPanel);
  useEffect(() => {
    store.start();
    prefetchEsg(); // 背景預先計算 ESG 月報
  }, []);
  useEffect(() => {
    if (tab !== 'sim') store.setPlaying(false);
  }, [tab]);
  const topbar = (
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
  );
  if (tab === 'sim') {
    return (
      <Stage>
        <div className="app">
          {topbar}
          <main><SimPage panel={panel} setPanel={setPanel} /></main>
        </div>
      </Stage>
    );
  }
  return (
    <div className="app app-flow">
      {topbar}
      <main>
        {tab === 'esg' && <EsgReport />}
        {tab === 'docs' && <ModelDocs />}
      </main>
    </div>
  );
}
