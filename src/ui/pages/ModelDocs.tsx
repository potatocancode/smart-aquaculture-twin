import katex from 'katex';
import 'katex/dist/katex.min.css';
import { AERATOR, BIO, CARBON_FACTOR, CONTROL, LIGHT, MPC, POND, SAFETY, TARIFF_PERIODS, TARIFF_RATES, TIER_LABEL, pondVolume } from '../../config';
import { kAerFromSpec } from '../../model/dynamics';
import { doSat } from '../../model/oxygen';

function Tex({ children, block = true }: { children: string; block?: boolean }) {
  const html = katex.renderToString(children, { displayMode: block, throwOnError: false });
  return block ? <div className="tex" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}
const T = ({ c }: { c: string }) => <Tex block={false}>{c}</Tex>;

const kAer = kAerFromSpec(AERATOR.powerKW, AERATOR.sae, pondVolume());

type Row = [string, string, string, string];
const PARAMS: Row[] = [
  ['A', '池面積', `${POND.areaM2.toLocaleString()} m²`, '假設值（0.5 公頃）'],
  ['h', '平均水深', `${POND.depthM} m`, '假設值'],
  ['V', '池水體積', `${pondVolume().toLocaleString()} m³`, 'A × h'],
  ['S', '鹽度', `${POND.salinity} ppt`, '假設值（半鹹水白蝦池）'],
  ['\\bar T', '日均水溫', `${POND.meanTempC} °C`, '假設值（夏季）'],
  ['\\Delta T', '水溫日振幅', `${POND.tempAmplitudeC} °C`, '假設值，最高溫 15:00'],
  ['P_{max}', '最大光合產氧 (20 °C)', `${BIO.pMax} mg/L/h`, '校正值'],
  ['r_{bio}', '白蝦呼吸速率 (20 °C)', `${BIO.rBio} g O₂/kg/h`, '校正假設值'],
  ['B', '生物量密度', `${BIO.biomass} kg/m³`, '假設值'],
  ['r_{sed}', '底泥與水體耗氧 (20 °C)', `${BIO.rSed} mg/L/h`, '校正值'],
  ['\\theta', '溫度修正係數', `${BIO.theta}`, '假設值（文獻中 1.024 用於修正增氧傳輸係數；套用於生物反應為本模型簡化）'],
  ['K_{nat}', '自然再曝氣係數', `${BIO.kNat} 1/h`, '假設值'],
  ['P_{aer}', '單台水車功率', `${AERATOR.powerKW} kW (2 HP)`, '⚠ 待組員依銘牌核對'],
  ['SAE', '標準曝氣效率', `${AERATOR.sae} kg O₂/kWh`, 'Boyd (1998) 平均 2.2、範圍 1.1–3.0；取偏保守值'],
  ['N', '水車台數', `${AERATOR.count} 台`, '需求規格'],
  ['K_{aer}', '單台等效 KLa', `${kAer.toFixed(4)} 1/h`, '由規格推算'],
  ['DO_{min}', '安全閾值', `${CONTROL.threshold} mg/L`, '本研究設計值'],
  ['\\delta', 'MPC 安全裕度', `${CONTROL.margin} mg/L`, '需求規格'],
  ['\\lambda', '碳排權重', `${CONTROL.lambda} 元/kgCO₂e`, '影子碳價，參考碳費一般費率 300 元/公噸'],
  ['EF', '電力排碳係數', `${CARBON_FACTOR} kgCO₂e/kWh`, '能源署 114 年度公告'],
];

export function ModelDocs() {
  const periods = TARIFF_PERIODS.new2024.summer;
  return (
    <div className="docs">
      <header>
        <h2>數位孿生養殖池：水質模型與最佳化排程</h2>
        <p className="lead">本頁所有數值皆即時讀取自 <code>src/config.ts</code>，參數更新後自動同步。</p>
      </header>

      <section>
        <h3>1. 溶氧質量平衡</h3>
        <Tex>{String.raw`\frac{d\,DO}{dt} = P(t) - R(t) + K_{nat}\,(DO_{sat}-DO) + n(t)\,K_{aer}\,(DO_{sat}-DO)`}</Tex>
        <p>以 1 分鐘步長的 Euler 法積分，並截斷 <T c="DO \ge 0" />。</p>
        <div className="cols">
          <div>
            <h4>光合作用產氧</h4>
            <Tex>{String.raw`P(t) = P_{max}\cdot\frac{I(t)}{I_{max}}\cdot\theta^{\,T-20}`}</Tex>
            <Tex>{String.raw`\frac{I(t)}{I_{max}} = \sin\!\left(\pi\,\frac{t-t_{rise}}{t_{set}-t_{rise}}\right)\cdot c_{cloud}\cdot(1+\varepsilon_t)`}</Tex>
            <p>日出 {String(LIGHT.sunriseH).padStart(2, '0')}:00、日落 {LIGHT.sunsetH}:00；雲量係數 晴 {LIGHT.cloudFactor.sunny}、多雲 {LIGHT.cloudFactor.cloudy}、陰雨 {LIGHT.cloudFactor.rainy}；<T c="\varepsilon_t" /> 為 AR(1) 擾動（σ = {LIGHT.noiseStd}）。</p>
          </div>
          <div>
            <h4>呼吸耗氧與水溫</h4>
            <Tex>{String.raw`R(t) = \left(r_{bio}\,B + r_{sed}\right)\theta^{\,T-20}`}</Tex>
            <Tex>{String.raw`T(t) = \bar T + \Delta T\cos\!\left(\frac{2\pi\,(t-15)}{24}\right)`}</Tex>
          </div>
        </div>
        <div>
          <div>
            <h4>飽和溶氧（Benson &amp; Krause, 1984）</h4>
            <Tex>{String.raw`\ln C^{*} = -139.34411 + \frac{1.575701\times10^{5}}{T_K} - \frac{6.642308\times10^{7}}{T_K^{2}} + \frac{1.2438\times10^{10}}{T_K^{3}} - \frac{8.621949\times10^{11}}{T_K^{4}} - S\left(0.017674 - \frac{10.754}{T_K} + \frac{2140.7}{T_K^{2}}\right)`}</Tex>
            <p>驗證：25 °C、S = 0 時 <T c={`C^* = ${doSat(25, 0).toFixed(3)}`} /> mg/L；預設條件（{POND.meanTempC} °C、{POND.salinity} ppt）為 {doSat(POND.meanTempC, POND.salinity).toFixed(2)} mg/L。</p>
          </div>
          <div>
            <h4>水車等效傳氧係數</h4>
            <Tex>{String.raw`K_{aer} = \frac{P_{aer}\cdot SAE}{V\cdot DO_{sat,20}} = \frac{${AERATOR.powerKW}\times${AERATOR.sae}\times10^{3}}{${pondVolume()}\times${doSat(20, 0).toFixed(2)}} = ${kAer.toFixed(4)}\ \text{h}^{-1}`}</Tex>
          </div>
        </div>
        <h4>脫氣：為什麼白天全開反而讓 DO 較低</h4>
        <p>
          增氧項 <T c="n\,K_{aer}(DO_{sat}-DO)" /> 的方向取決於 DO 與飽和值的大小。晴天下午藻類光合作用使 DO 過飽和
          （<T c="DO > DO_{sat}" />，例如 10 mg/L 對 {doSat(POND.meanTempC + POND.tempAmplitudeC, POND.salinity).toFixed(1)} mg/L），
          此項變成<strong>負值</strong>：水車攪動水面，把多餘的氧氣打回空氣中（脫氣）。
          因此 24 小時全開的池子下午 DO 反而比關閉水車的智慧排程低，既耗電又損失了「免費」的光合作用氧氣；
          這些氧原本可以撐過傍晚，延後夜間需要開機的時間。
        </p>
      </section>

      <section>
        <h3>2. 參數表</h3>
        <table className="param-table">
          <thead><tr><th>符號</th><th>名稱</th><th>數值 / 單位</th><th>來源 / 假設</th></tr></thead>
          <tbody>
            {PARAMS.map(([sym, name, val, src]) => (
              <tr key={name}>
                <td><T c={sym} /></td><td>{name}</td><td className="num">{val}</td>
                <td className={src.startsWith('⚠') ? 'todo' : ''}>{src}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">
          校正目標（皆有自動化測試）：不開水車時凌晨 04–06 時 DO &lt; 3 mg/L；下午過飽和 8–12 mg/L；{AERATOR.count} 台全開時夜間 DO ≥ 4.5 mg/L。
          原規格 1 HP × 4 台的增氧能力不足以同時滿足三項條件，故改用 2 HP × 4 台。
        </p>
      </section>

      <section>
        <h3>3. 時間電價（農漁業適用低壓電力三段式・夏月平日）</h3>
        <div className="tariff-strip">
          {periods.map((p) => (
            <div key={p.start} className={`tier tier-${p.tier}`} style={{ flex: p.end - p.start }}>
              <b>{TIER_LABEL[p.tier]}</b>
              <span>{String(p.start).padStart(2, '0')}–{p.end}:00</span>
              <span>{TARIFF_RATES.summer.weekday[p.tier]} 元/度</span>
            </div>
          ))}
        </div>
        <p className="note">
          週六：夏月 09:00–24:00 半尖峰 {TARIFF_RATES.summer.saturday.semi} 元/度、其餘離峰 {TARIFF_RATES.summer.saturday.off} 元/度。
          週日及離峰日：全天離峰 {TARIFF_RATES.summer.sunday.off} 元/度。
          非夏月平日無尖峰：06:00–11:00、14:00–24:00 半尖峰 {TARIFF_RATES.nonSummer.weekday.semi} 元/度，
          00:00–06:00、11:00–14:00 離峰 {TARIFF_RATES.nonSummer.weekday.off} 元/度。
          ESG 月報第 1 天設為週一，週末套用對應電價；即時模擬為夏月平日。
        </p>
        <p className="note">
          來源：台灣電力公司〈詳細電價表〉（114/11/17 經濟部經授能字第11400334600號函同意備查），附錄二，二、低壓電力電價，頁72。
        </p>
      </section>

      <section>
        <h3>4. 最佳化問題（MPC）</h3>
        <p>每 {MPC.replanMin} 分鐘以實測 DO 為起點，規劃未來 {MPC.horizonH} 小時、每 {MPC.slotMin} 分鐘一個決策時段（K = {(MPC.horizonH * 60) / MPC.slotMin}）：</p>
        <Tex>{String.raw`\min_{n_1,\dots,n_K}\ \sum_{k=1}^{K} n_k\,P_{aer}\,\Delta t\,\big(c_k + \lambda\cdot EF\big)`}</Tex>
        <Tex>{String.raw`\text{s.t.}\quad
\begin{aligned}
&DO_{k+1} = DO_k + \Delta t\big[\hat P_k - R_k + (K_{nat} + n_k K_{aer})(DO_{sat,k} - DO_k)\big] \\
&DO_k \ \ge\ DO_{min} + \delta \qquad \forall k \\
&n_k \in \{0,1,\dots,N\} \\
&n_{k} > n_{k-1} \Rightarrow n_{k+1} \ge n_{k} \quad (\text{最少運轉 } ${MPC.minOnMin}\ \text{分}) \\
&n_{k} < n_{k-1} \Rightarrow \text{停機至少 } ${MPC.minOffMin}\ \text{分}
\end{aligned}`}</Tex>
        <p>
          <T c="c_k" /> 為該時段電價，<T c="\hat P_k" /> 為以「天氣預報 + 持續性修正」估計的光合產氧：
        </p>
        <Tex>{String.raw`\hat c_{cloud}(t+\tau) = c^{fc}_{cloud}(t+\tau) + \big(c^{obs}_{cloud}(t) - c^{fc}_{cloud}(t)\big)\,e^{-\tau/180\,\text{min}}`}</Tex>
        <h4>求解方法：動態規劃（LP 公式化後的近似求解）</h4>
        <p>
          增氧項 <T c="n_k\,(DO_{sat}-DO_k)" /> 是決策變數與狀態相乘的<strong>雙線性項</strong>，加上 <T c="n_k" /> 為整數，
          原問題是非凸的混合整數非線性規劃。若把 DO 動態對 <T c="DO_k" /> 線性化，即成為上式的線性規劃形式；
          本系統改以動態規劃精確處理非線性動態：把 DO 離散為 {MPC.gridStep} mg/L 網格（0–{MPC.gridMax} mg/L），
          狀態為 (DO, 上一時段台數, 啟停鎖定)，逆向求 Bellman 方程：
        </p>
        <Tex>{String.raw`V_k(DO, n_{k-1}, \ell) = \min_{n_k\ \text{可行}}\ \Big[n_k P_{aer}\Delta t\,(c_k+\lambda EF) + M\!\!\int\!\big(DO_{min}+\delta - DO\big)^{+}dt + V_{k+1}(DO', n_k, \ell')\Big]`}</Tex>
        <p>
          DO 限制以大 M 罰項（M = 10⁴ 元 / mg·L⁻¹·h）作軟約束，確保初始 DO 已偏低時仍有解（此時解趨近全開）。
          網格插值誤差約 0.05 mg/L，由安全裕度 δ 吸收。每次求解約 5 ms（需求上限 50 ms），只執行第一個時段後即滾動重規劃。
          啟停限制在機群層級施加（比逐台限制更保守，故必定可行）。
        </p>
      </section>

      <section>
        <h3>5. 安全層（優先權最高）</h3>
        <ul>
          <li>實測 <T c={`DO < DO_{min} + ${SAFETY.forceOnOffset}`} /> → 立即強制全開，直到 <T c={`DO \\ge DO_{min} + ${SAFETY.releaseOffset}`} /> 才解除（遲滯，避免頻繁切換）。</li>
          <li>Fail-safe：控制訊號中斷（斷網 / AI 失效）時，現場 PLC 看門狗自動接管，水車強制全開。</li>
        </ul>
      </section>

      <section>
        <h3>6. 基準策略與 KPI</h3>
        <ul>
          <li>A 傳統：24 小時 N 台全開。</li>
          <li>B 固定定時：{CONTROL.fixedOnHour}:00–{String(CONTROL.fixedOffHour).padStart(2, "0")}:00 全開，沒有預測能力。</li>
          <li>C 智慧：MPC + 安全層。</li>
        </ul>
        <Tex>{String.raw`\text{電費} = \sum_t n_t\,P_{aer}\,\Delta t\,c_t,\qquad \text{碳排} = EF\sum_t n_t\,P_{aer}\,\Delta t,\qquad \text{節省率} = \frac{\text{電費}_A - \text{電費}_C}{\text{電費}_A}`}</Tex>
      </section>
    </div>
  );
}
