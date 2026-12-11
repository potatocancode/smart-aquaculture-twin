"""畫 DO 日夜循環圖（晴天、不開水車）。資料來自 do-cycle.ts 產生的 ../assets/do-cycle.json。"""
import json, pathlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ASSETS = pathlib.Path(__file__).resolve().parent.parent / "assets"
d = json.loads((ASSETS / "do-cycle.json").read_text(encoding="utf-8"))
BG, TEXT, MUTED, GRID = "#081719", "#e9f5f1", "#9dbdb5", "#1d3a3e"
C, RED, AMBER = "#5ff0c2", "#ff5a6e", "#e0a84a"
TIER = {"peak": ("#ff4d5e", 0.16, "尖峰"), "semi": ("#f5a524", 0.08, "半尖峰"), "off": ("#50a0ff", 0.07, "離峰")}

plt.rcParams.update({"font.family": "Microsoft JhengHei", "font.size": 15, "axes.unicode_minus": False})
fig, ax = plt.subplots(figsize=(8.6, 5.0), dpi=250)
fig.patch.set_facecolor(BG); ax.set_facecolor(BG)
h = [m / 60 for m in range(len(d["do"]))]
ymax = 12.5

for t in d["tariff"]:
    col, a, lab = TIER[t["tier"]]
    ax.axvspan(t["start"], t["end"], color=col, alpha=a, lw=0)
    ax.text((t["start"] + t["end"]) / 2, ymax - 0.35, lab, ha="center", va="top", color=col, fontsize=14, fontweight="bold", alpha=0.95)

ax.plot(h, d["sat"], color=MUTED, lw=1.6, ls=(0, (5, 4)), label="飽和溶氧 DO_sat")
ax.axhline(d["threshold"], color=RED, lw=2, ls=(0, (6, 4)))
ax.text(23.8, d["threshold"] - 0.25, f"安全閾值 {d['threshold']:.1f} mg/L", color=RED, ha="right", va="top", fontsize=15, fontweight="bold")
ax.plot(h, d["do"], color=C, lw=3.6)

mn, mx = d["min"], d["max"]
mnh, mxh = mn["minute"] / 60, mx["minute"] / 60
ax.scatter([mnh], [mn["value"]], s=90, color=RED, zorder=5, edgecolor=BG, lw=2)
ax.annotate(f"黎明最低點\n{mn['value']:.1f} mg/L（{int(mnh):02d}:{mn['minute'] % 60:02d}）", (mnh, mn["value"]), xytext=(mnh + 1.0, 0.7),
            color=TEXT, fontsize=16, fontweight="bold", va="bottom", arrowprops=dict(arrowstyle="-", color=TEXT, lw=1.2))
ax.scatter([mxh], [mx["value"]], s=70, color=C, zorder=5, edgecolor=BG, lw=2)
ax.annotate(f"下午過飽和 {mx['value']:.1f} mg/L", (mxh, mx["value"]), xytext=(mxh - 0.3, mx["value"] + 1.05),
            color=C, fontsize=16, fontweight="bold", ha="center")

# 光合作用上升段（日出後）與夜間下降段（日落後）：箭頭平行於曲線、往外側平移，不壓到曲線
def arrow(x0, x1, dx, dy, text, tx, ty, ha, color):
    y0, y1 = d["do"][int(x0 * 60)], d["do"][int(x1 * 60)]
    ax.annotate("", (x1 + dx, y1 + dy), xytext=(x0 + dx, y0 + dy),
                arrowprops=dict(arrowstyle="-|>", color=color, lw=2.6, mutation_scale=22))
    ax.text(tx, ty, text, color=color, fontsize=16, fontweight="bold", ha=ha, va="center")
arrow(9.6, 12.6, -1.0, 0.0, "光合作用上升段", 9.2, 8.2, "right", AMBER)
arrow(19.0, 23.0, 0.0, 1.1, "夜間下降段", 21.6, 9.6, "center", MUTED)

ax.set_xlim(0, 24); ax.set_ylim(0, ymax)
ax.set_xticks(range(0, 25, 3)); ax.set_xticklabels([f"{x:02d}:00" for x in range(0, 25, 3)])
ax.set_ylabel("DO (mg/L)", color=MUTED)
ax.tick_params(colors=MUTED, labelsize=14)
for s in ax.spines.values(): s.set_visible(False)
ax.grid(axis="y", color=GRID, lw=1)
ax.legend(loc="upper left", bbox_to_anchor=(0.0, 0.93), frameon=False, labelcolor=MUTED, fontsize=13)
fig.tight_layout()
fig.savefig(ASSETS / "do-cycle.png", facecolor=BG)
print("wrote", ASSETS / "do-cycle.png")
