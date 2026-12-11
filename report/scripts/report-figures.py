"""書面報告圖表（白底、適合列印）。資料來自 ../assets/report-data.json（report-data.ts 計算）。
執行：python report-figures.py
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "assets"
D = json.loads((OUT / "report-data.json").read_text(encoding="utf8"))

for f in ("msjh.ttc", "msjhbd.ttc"):
    p = Path("C:/Windows/Fonts") / f
    if p.exists():
        fm.fontManager.addfont(str(p))
plt.rcParams.update({
    "font.family": ["Microsoft JhengHei", "DejaVu Sans"],
    "font.size": 11, "axes.titlesize": 12, "axes.labelsize": 11,
    "axes.spines.top": False, "axes.spines.right": False,
    "axes.edgecolor": "#555555", "axes.linewidth": 0.8,
    "xtick.color": "#333333", "ytick.color": "#333333",
    "legend.frameon": False, "savefig.dpi": 300, "figure.dpi": 100,
    "mathtext.fontset": "stix",
})

INK, MUTED, GRID = "#1A1A1A", "#666666", "#DDDDDD"
COL = {"A": "#C9771A", "B": "#6B5FC7", "C": "#0F7C74"}
NAME = {"A": "24 小時全開", "B": "固定定時", "C": "智慧排程"}
RED = "#C8372D"
TIER_FILL = {"peak": "#F6D7B0", "semi": "#FBEBD6", "off": "#FFFFFF"}
TIER_NAME = {"peak": "尖峰", "semi": "半尖峰", "off": "離峰"}
thr = D["config"]["control"]["threshold"]


def hours(n):
    return np.arange(n) / 60.0


def xaxis(ax):
    ax.set_xlim(0, 24)
    ax.set_xticks(range(0, 25, 3))
    ax.set_xticklabels([f"{h:02d}:00" for h in range(0, 25, 3)])
    ax.grid(axis="y", color=GRID, lw=0.6)


def tariff_bands(ax, label=True):
    for p in D["config"]["tariff"]["periods"]["summer"]:
        if p["tier"] == "off":
            continue
        ax.axvspan(p["start"], p["end"], color=TIER_FILL[p["tier"]], lw=0, zorder=0)
        if label:
            ax.text((p["start"] + p["end"]) / 2, 1.0, TIER_NAME[p["tier"]], transform=ax.get_xaxis_transform(),
                    ha="center", va="bottom", fontsize=9, color="#9A5B12")


def save(fig, name):
    fig.savefig(OUT / name, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print("wrote", name)


# ---------------------------------------------------------------- 圖 2-1 溶氧日夜循環（不開水車）
c = D["cycle"]
t = hours(len(c["do"]))
fig, ax = plt.subplots(figsize=(6.3, 3.0))
ax.axvspan(0, c["sunrise"], color="#EEF0F4", lw=0, zorder=0)
ax.axvspan(c["sunset"], 24, color="#EEF0F4", lw=0, zorder=0)
ax.plot(t, c["sat"], color=MUTED, lw=1.2, ls="--", label="飽和溶氧 DO$_{sat}$")
ax.plot(t, c["do"], color=COL["C"], lw=2.2, label="溶氧 DO（不開水車）")
ax.axhline(thr, color=RED, lw=1.0, ls=(0, (4, 3)))
ax.text(23.8, thr + 0.15, f"安全閾值 {thr:.1f} mg/L", color=RED, ha="right", va="bottom", fontsize=9)
do = np.array(c["do"])
i0, i1 = int(do.argmin()), int(do.argmax())
ax.plot([t[i0]], [do[i0]], "o", color=COL["C"], ms=5)
ax.annotate(f"最低 {do[i0]:.1f}（{i0 // 60:02d}:{i0 % 60:02d}）", (t[i0], do[i0]), (t[i0] + 1.2, do[i0] - 0.2), fontsize=9, va="top")
ax.plot([t[i1]], [do[i1]], "o", color=COL["C"], ms=5)
ax.annotate(f"最高 {do[i1]:.1f}（{i1 // 60:02d}:{i1 % 60:02d}）", (t[i1], do[i1]), (t[i1] - 0.5, do[i1] + 0.4), fontsize=9, ha="right")
ax.text(c["sunrise"] / 2, 0.97, "夜間", transform=ax.get_xaxis_transform(), ha="center", va="top", fontsize=9, color=MUTED)
ax.text((c["sunset"] + 24) / 2, 0.97, "夜間", transform=ax.get_xaxis_transform(), ha="center", va="top", fontsize=9, color=MUTED)
xaxis(ax)
ax.set_ylim(0, max(11, do.max() + 1.2))
ax.set_ylabel("DO (mg/L)")
ax.set_xlabel("時間")
ax.legend(loc="upper left", fontsize=9, bbox_to_anchor=(0.0, 0.9))
save(fig, "fig2-1-do-cycle.png")

# ---------------------------------------------------------------- 圖 2-2 時間電價
rates = D["config"]["tariff"]["rates"]
per = D["config"]["tariff"]["periods"]
wk = D["config"]["tariff"]["weekend"]


def step_series(periods, table):
    xs, ys = [], []
    for p in periods:
        xs += [p["start"], p["end"]]
        ys += [table[p["tier"]], table[p["tier"]]]
    return xs, ys


fig, ax = plt.subplots(figsize=(6.3, 2.9))
lines = [
    ("夏月平日", per["summer"], rates["summer"]["weekday"], "#B0421C", "-"),
    ("夏月週六", wk["saturday"]["summer"], rates["summer"]["saturday"], "#C9771A", "--"),
    ("夏月週日", wk["sunday"]["summer"], rates["summer"]["sunday"], "#8A8A8A", ":"),
    ("非夏月平日", per["nonSummer"], rates["nonSummer"]["weekday"], "#2E6E9E", "-."),
]
for lab, ps, tb, col, ls in lines:
    xs, ys = step_series(ps, tb)
    ax.plot(xs, ys, color=col, lw=2, ls=ls, label=lab)
xaxis(ax)
ax.set_ylim(0, 6)
ax.set_ylabel("元/度（kWh）")
ax.set_xlabel("時間")
ax.legend(ncol=4, fontsize=9, loc="upper left")
save(fig, "fig2-2-tariff.png")


# ---------------------------------------------------------------- 方塊圖工具
def box(ax, x, y, w, h, text, fc, ec, fs=12, color=INK, lw=1.4, ls="-"):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.08", fc=fc, ec=ec, lw=lw, ls=ls))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs, color=color, linespacing=1.4)


def arrow(ax, p, q, color=MUTED, lw=1.4, cs="arc3"):
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle="-|>", mutation_scale=14, color=color, lw=lw, connectionstyle=cs))


# ---------------------------------------------------------------- 圖 3-1 四層架構
fig, ax = plt.subplots(figsize=(6.3, 2.6))
ax.set_xlim(-0.1, 10.1); ax.set_ylim(0, 4); ax.axis("off")
layers = [
    ("① 感測層", "溶氧、水溫、用電\n（本研究以\n數位孿生模擬）", "#FBF1E4", COL["A"], "--"),
    ("② 資料層", "每分鐘量測\n天氣預報\n時間電價", "#F2F2F2", "#888888", "-"),
    ("③ 預測與\n最佳化層", "溶氧模型\n預測 6 小時\nMPC、安全層", "#E3F0EE", COL["C"], "-"),
    ("④ 儀表板與\n告警層", "網站儀表板\n事件日誌\nESG 月報", "#F2F2F2", "#888888", "-"),
]
w, gap = 2.2, (10 - 4 * 2.2) / 3
for i, (h, d, fc, ec, ls) in enumerate(layers):
    x = i * (w + gap)
    ax.add_patch(FancyBboxPatch((x, 0.4), w, 3.1, boxstyle="round,pad=0.02,rounding_size=0.12", fc=fc, ec=ec, lw=1.4, ls=ls))
    ax.text(x + w / 2, 2.8, h, ha="center", va="center", fontsize=10.5, fontweight="bold", color=INK, linespacing=1.3)
    ax.text(x + w / 2, 1.3, d, ha="center", va="center", fontsize=8.5, color="#333333", linespacing=1.5)
    if i < 3:
        arrow(ax, (x + w + 0.03, 1.95), (x + w + gap - 0.03, 1.95))
save(fig, "fig3-1-architecture.png")

# ---------------------------------------------------------------- 圖 4-1 MPC 滾動規劃循環
mpc = D["config"]["mpc"]
fig, ax = plt.subplots(figsize=(6.3, 2.4))
ax.set_xlim(-0.1, 10.1); ax.set_ylim(0, 3.6); ax.axis("off")
steps = [("① 預測", f"未來 {mpc['horizonH']} 小時\n的溶氧變化"), ("② 規劃", "電費＋λ×碳排\n最小的排程"), ("③ 執行", "只執行\n第一個時段"), ("④ 量測", "以實測 DO\n作為新起點")]
w, gap = 2.15, (10 - 4 * 2.15) / 3
for i, (h, d) in enumerate(steps):
    x = i * (w + gap)
    fc, ec = ("#E3F0EE", COL["C"]) if i < 2 else ("#FBF1E4", COL["A"])
    ax.add_patch(FancyBboxPatch((x, 1.45), w, 1.7, boxstyle="round,pad=0.02,rounding_size=0.12", fc=fc, ec=ec, lw=1.4))
    ax.text(x + w / 2, 2.75, h, ha="center", va="center", fontsize=11, fontweight="bold")
    ax.text(x + w / 2, 1.95, d, ha="center", va="center", fontsize=8.5, color="#333333", linespacing=1.4)
    if i < 3:
        arrow(ax, (x + w + 0.03, 2.3), (x + w + gap - 0.03, 2.3))
xa, xb = w / 2, 3 * (w + gap) + w / 2
ax.plot([xb, xb, xa], [1.42, 0.75, 0.75], color=MUTED, lw=1.4)
arrow(ax, (xa, 0.75), (xa, 1.42))
ax.text(5, 0.45, f"每 {mpc['replanMin']} 分鐘重複一次（滾動時域）", ha="center", va="center", fontsize=9, color=MUTED)
save(fig, "fig4-1-mpc-loop.png")

# ---------------------------------------------------------------- 圖 4-2 三層安全設計
ct = D["config"]["control"]
fig, ax = plt.subplots(figsize=(6.3, 3.0))
ax.set_xlim(-0.1, 10.1); ax.set_ylim(0, 5); ax.axis("off")
rings = [
    (0.6, 0.2, 8.8, 4.6, "#E3F0EE", COL["C"], "第一層　MPC", f"預測 DO 須高於閾值＋{ct['margin']} mg/L 裕度"),
    (1.3, 0.55, 7.4, 3.05, "#FBF1E4", COL["A"], "第二層　安全層", f"實測 DO < {ct['threshold'] + ct['forceOn']:.1f} 強制全開，≥ {ct['threshold'] + ct['release']:.1f} 才解除"),
    (2.0, 0.9, 6.0, 1.45, "#F8E6E4", RED, "第三層　硬體 Fail-safe", "控制訊號中斷即全開"),
]
for x, y, w, h, fc, ec, t1, t2 in rings:
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.18", fc=fc, ec=ec, lw=1.5))
    ax.text(x + 0.25, y + h - 0.35, t1, ha="left", va="center", fontsize=10.5, fontweight="bold", color=ec)
    ax.text(x + 0.25, y + h - 0.8, t2, ha="left", va="center", fontsize=9, color="#333333")
save(fig, "fig4-2-safety.png")


# ---------------------------------------------------------------- 圖 6-1～6-3 單日情境
def scenario_fig(key, name, note=None):
    sc = D["scenarios"][key]
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(6.3, 4.6), sharex=True, gridspec_kw={"height_ratios": [2.2, 1], "hspace": 0.12})
    for ax in (a1, a2):
        tariff_bands(ax, label=ax is a1)
        for s0, s1 in sc["outages"]:
            ax.axvspan(s0 / 60, s1 / 60, color="#F3C9C4", alpha=0.6, lw=0, zorder=0)
    for k in ("A", "B", "C"):
        y = sc["runs"][k]["do"]
        a1.plot(hours(len(y)), y, color=COL[k], lw=2.0 if k == "C" else 1.5, label=NAME[k], zorder=3 if k == "C" else 2)
    a1.axhline(thr, color=RED, lw=1.0, ls=(0, (4, 3)))
    a1.text(0.2, thr - 0.12, f"安全閾值 {thr:.1f}", color=RED, fontsize=8.5, va="top")
    a1.set_ylabel("DO (mg/L)")
    a1.set_ylim(0, 12.5)
    a1.legend(ncol=3, fontsize=9, loc="upper left")
    if note:
        a1.text(note[0], note[1], note[2], fontsize=8.5, color="#8A2A22", va="bottom")
    for k, dy in (("A", 0.16), ("B", 0.0), ("C", -0.16)):
        n = np.array(sc["runs"][k]["n"], dtype=float)
        a2.step(hours(len(n)), n + dy, where="post", color=COL[k], lw=1.4 if k == "C" else 1.1)
    a2.set_ylim(-0.4, 4.6)
    a2.set_yticks(range(0, 5))
    a2.set_ylabel("運轉台數")
    a2.set_xlabel("時間")
    xaxis(a1); xaxis(a2)
    save(fig, f"fig6-{ {'sunny': 1, 'cloudBurst': 2, 'outage': 3}[key] }-{key}.png")


sim = D["config"]["sim"]
scenario_fig("sunny", "晴天")
scenario_fig("cloudBurst", "豪雨", (sim["cloudBurstHour"] + 0.2, 0.5, f"{sim['cloudBurstHour']:02d}:00 起實際轉為豪雨（預報為晴）"))
scenario_fig("outage", "斷網", (sim["outageStart"] + 0.1, 0.5, f"{sim['outageStart']}:00–{sim['outageEnd']}:00 斷網"))

# ---------------------------------------------------------------- 圖 6-4 天氣敏感度
sens = D["sensitivity"]["mixes"]
labels = {"晴多": "晴天多", "預設": "預設", "陰雨多": "陰雨多"}
fig, (a1, a2) = plt.subplots(1, 2, figsize=(6.3, 3.0), sharey=True, gridspec_kw={"wspace": 0.12})
ys = np.arange(len(sens))[::-1]
for ax, key, title, f in ((a1, "vsB", "相對固定定時的電費節省（%）", lambda r: -r["diffVsB"]), (a2, "vsA", "相對 24 小時全開的電費節省（%）", lambda r: r["saveVsA"])):
    for y, m in zip(ys, sens):
        v = np.array([f(r) for r in m["runs"]]) * 100
        mean = v.mean()
        col = COL["C"] if mean >= 0 else COL["A"]
        ax.barh(y + 0.12, mean, height=0.45, color=col, alpha=0.85)
        ax.plot([v.min(), v.max()], [y + 0.12, y + 0.12], color=INK, lw=1.2)
        ax.plot([v.min(), v.min()], [y + 0.02, y + 0.22], color=INK, lw=1.2)
        ax.plot([v.max(), v.max()], [y + 0.02, y + 0.22], color=INK, lw=1.2)
        rd = lambda x: int(np.floor(x + 0.5))  # 與簡報相同的四捨五入
        ax.text(1.5 if mean >= 0 else 0.5, y - 0.3, f"平均 {rd(mean)}%（{rd(v.min())}～{rd(v.max())}）", va="center", ha="left", fontsize=8)
    ax.axvline(0, color=MUTED, lw=0.8)
    ax.set_title(title, fontsize=10)
    ax.grid(axis="x", color=GRID, lw=0.6)
a1.set_xlim(-20, 70); a2.set_xlim(0, 90)
a1.set_yticks(ys + 0.05)
a1.set_ylim(-0.6, len(sens) - 0.5)
a1.set_yticklabels([f"{labels.get(m['label'], m['label'])}\n{m['mix']['sunny']}/{m['mix']['cloudy']}/{m['mix']['rainy']}" for m in sens])
save(fig, "fig6-4-sensitivity.png")

# ---------------------------------------------------------------- 圖 6-5 30 天累計電費
mo = D["monthly"]
fig, ax = plt.subplots(figsize=(6.3, 3.0))
days = [x["day"] for x in mo["daily"]]
for i, x in enumerate(mo["daily"]):
    if x["dayType"] != "weekday":
        ax.axvspan(x["day"] - 0.5, x["day"] + 0.5, color="#EEF0F4", lw=0, zorder=0)
for k in ("A", "B", "C"):
    cum = np.cumsum([x["cost"][k] for x in mo["daily"]])
    ax.plot(days, cum, color=COL[k], lw=2, marker="o", ms=2.5, label=f"{NAME[k]}（{cum[-1]:,.0f} 元）")
ax.set_xlim(0.5, len(days) + 0.5)
ax.set_xlabel("第幾天（第 1 天為週一；灰底為週六、週日）")
ax.set_ylabel("累計電費（元）")
ax.grid(axis="y", color=GRID, lw=0.6)
ax.legend(fontsize=9, loc="upper left")
save(fig, "fig6-5-monthly.png")
