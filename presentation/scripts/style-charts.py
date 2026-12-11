"""三種風格樣張用的 DO 日夜循環圖與背景漸層（資料來自 assets/do-cycle.json，由 do-cycle.ts 計算）。"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / "assets"
OUT = A / "v2"
OUT.mkdir(exist_ok=True)

fm.fontManager.addfont("C:/Windows/Fonts/msjh.ttc")
fm.fontManager.addfont("C:/Windows/Fonts/msjhbd.ttc")
fm.fontManager.addfont("C:/Windows/Fonts/bahnschrift.ttf")
plt.rcParams["font.family"] = ["Microsoft JhengHei"]
plt.rcParams["axes.unicode_minus"] = False

d = json.loads((A / "do-cycle.json").read_text(encoding="utf8"))
do = np.array(d["do"])
t = np.arange(len(do)) / 60.0
mn, mx = d["min"], d["max"]
thr = d["threshold"]
peak = [p for p in d["tariff"] if p["tier"] == "peak"][0]


def hm(minute):
    return f"{minute // 60:02d}:{minute % 60:02d}"


STYLES = {
    # 紀實攝影風：白底、深潟湖藍線、琥珀尖峰帶
    "photo": dict(bg="white", ink="#0B2A3C", muted="#5B6B75", line="#0F7C74", thr="#C8372D",
                  band="#F2A541", band_a=0.16, grid="#E3E8EB", glow=False),
    # 極簡科技風：白底、近黑、單一青綠強調
    "minimal": dict(bg="white", ink="#101418", muted="#7A838A", line="#00A39A", thr="#101418",
                    band="#101418", band_a=0.05, grid="#FFFFFF", glow=False),
    # 深海漸層風：透明底、發光青綠線
    "deep": dict(bg="none", ink="#E8F4F4", muted="#8FB3BA", line="#4FE3D0", thr="#FF6B6B",
                 band="#F5B544", band_a=0.14, grid="#1E4A57", glow=True),
}


def chart(name, s, w=11.6, h=5.0):
    fig, ax = plt.subplots(figsize=(w, h), dpi=220)
    transparent = s["bg"] == "none"
    if not transparent:
        fig.patch.set_facecolor(s["bg"])
        ax.set_facecolor(s["bg"])
    else:
        fig.patch.set_alpha(0)
        ax.patch.set_alpha(0)

    ax.axvspan(peak["start"], peak["end"], color=s["band"], alpha=s["band_a"], lw=0)
    ax.text(peak["end"] - 0.2, 10.45, "尖峰電價", ha="right", va="top",
            fontsize=17, color=s["muted"] if name == "minimal" else s["band"], fontweight="bold")

    ax.axhline(thr, color=s["thr"], lw=1.6, ls=(0, (5, 4)))
    ax.text(23.8, thr - 0.2, f"安全閾值 {thr:.1f} mg/L", fontsize=16, color=s["thr"], va="top", ha="right")

    if s["glow"]:
        for lw, a in [(14, 0.05), (9, 0.08), (5, 0.16)]:
            ax.plot(t, do, color=s["line"], lw=lw, alpha=a, solid_capstyle="round")
    ax.plot(t, do, color=s["line"], lw=3.2, solid_capstyle="round")

    for p, dy, va, dx, ha in [(mn, -0.55, "top", 0, "center"), (mx, 0.15, "bottom", -0.5, "right")]:
        x = p["minute"] / 60
        ax.plot([x], [p["value"]], "o", ms=10, color=s["line"], mec=s["bg"] if not transparent else "#03121F", mew=2.5)
        label = f"{p['value']:.1f} mg/L  {hm(p['minute'])}"
        ax.text(x + dx, p["value"] + dy, label, ha=ha, va=va, fontsize=18, color=s["ink"], fontweight="bold")

    ax.set_xlim(0, 24)
    ax.set_ylim(0, 10.6)
    ax.set_xticks(range(0, 25, 3))
    ax.set_xticklabels([f"{h:02d}:00" for h in range(0, 25, 3)])
    ax.set_yticks([0, 2, 4, 6, 8, 10])
    ax.tick_params(colors=s["muted"], labelsize=15, length=0, pad=8)
    for sp in ax.spines.values():
        sp.set_visible(False)
    ax.grid(axis="y", color=s["grid"], lw=1)
    ax.set_axisbelow(True)
    ax.set_ylabel("溶氧 DO (mg/L)", color=s["muted"], fontsize=15, labelpad=10)
    fig.tight_layout(pad=0.4)
    fig.savefig(OUT / f"do-{name}.png", transparent=transparent)
    plt.close(fig)


for k, s in STYLES.items():
    chart(k, s)

# 深海漸層背景（pptxgenjs 不支援漸層填色，改用圖片）
W, H = 1920, 1080
y = np.linspace(0, 1, H)[:, None]
x = np.linspace(0, 1, W)[None, :]
tt = np.clip(0.65 * y + 0.35 * x, 0, 1)
top = np.array([3, 18, 31], float)
mid = np.array([6, 52, 68], float)
bot = np.array([9, 96, 98], float)
rgb = np.where(tt[..., None] < 0.6,
               top + (mid - top) * (tt[..., None] / 0.6),
               mid + (bot - mid) * ((tt[..., None] - 0.6) / 0.4))
# 右下柔光
r = np.sqrt((x - 0.85) ** 2 + (y - 0.95) ** 2)
rgb += (np.clip(1 - r / 0.7, 0, 1) ** 2)[..., None] * np.array([10, 40, 36])
Image.fromarray(np.clip(rgb, 0, 255).astype("uint8")).save(OUT / "bg-deep.png")

# 封面照片的漸層遮罩（左下深、右上透明），讓白字在任何照片上都讀得到
a = np.clip(1.15 - 0.55 * x - 0.0 * y, 0, 1) * np.clip(0.25 + 0.95 * y, 0, 1)
shade = np.zeros((H, W, 4), "uint8")
shade[..., :3] = (4, 20, 30)
shade[..., 3] = (np.clip(a, 0, 0.88) * 255).astype("uint8")
Image.fromarray(shade, "RGBA").save(OUT / "shade-cover.png")


# 只有曲線的 DO 線條，當作封面的視覺記號
def line_only(name, color, glow):
    fig = plt.figure(figsize=(13.333, 3.0), dpi=200)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_axis_off()
    fig.patch.set_alpha(0)
    tt2 = np.concatenate([t - 24, t, t + 24])
    dd = np.concatenate([do, do, do])
    if glow:
        for lw, al in [(22, 0.04), (13, 0.08), (7, 0.18)]:
            ax.plot(tt2, dd, color=color, lw=lw, alpha=al)
    ax.plot(tt2, dd, color=color, lw=3.0)
    ax.set_xlim(-3, 27)
    ax.set_ylim(1.4, 10.3)
    fig.savefig(OUT / f"line-{name}.png", transparent=True)
    plt.close(fig)


line_only("minimal", "#00A39A", False)
line_only("deep", "#4FE3D0", True)
print("ok")
