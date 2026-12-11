"""v2 簡報的圖像素材：筆電外框截圖（含陰影）、DO 日夜循環主圖。
資料來自 assets/do-cycle.json（do-cycle.ts 計算）與網站截圖（capture.mjs）。
執行：python v2-art.py
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / "assets"
OUT = A / "v2"
OUT.mkdir(exist_ok=True)

INK, TEAL, AMBER, RED, MUTED, GRID = "#0B2A3C", "#0F7C74", "#C9771A", "#C8372D", "#5B6B75", "#DDD5C6"
BG = "#F4EDE2"  # 簡報內容頁的暖米白（取樣自 design-reference 的 Canva 範本）


# ---------------------------------------------------------------- 筆電外框
def laptop(src, dst, shadow_dark=False):
    shot = Image.open(A / src).convert("RGB")
    sw, sh = 1600, int(1600 * shot.height / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    bez, top = 34, 40
    lw, lh = sw + 2 * bez, sh + bez + top
    base_h, overhang = 46, 120
    W, H = lw + 2 * overhang + 160, lh + base_h + 200
    ox, oy = (W - lw) // 2, 60
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    # 陰影：底座下方的柔和投影
    sh_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(sh_layer)
    a = 150 if shadow_dark else 90
    d.rounded_rectangle([ox + 30, oy + 60, ox + lw - 30, oy + lh + base_h + 40], 40, fill=(0, 0, 0, a))
    sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(38))
    canvas = Image.alpha_composite(canvas, sh_layer)

    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle([ox, oy, ox + lw, oy + lh + 20], 34, fill=(28, 31, 36, 255))  # 螢幕框
    d.ellipse([ox + lw // 2 - 6, oy + 14, ox + lw // 2 + 6, oy + 26], fill=(60, 66, 72, 255))  # 鏡頭
    canvas.paste(shot, (ox + bez, oy + top))
    # 底座：比螢幕寬的淺灰板，中央凹槽
    by = oy + lh + 8
    d.rounded_rectangle([ox - overhang, by, ox + lw + overhang, by + base_h], 22, fill=(200, 205, 210, 255))
    d.rectangle([ox - overhang + 10, by, ox + lw + overhang - 10, by + 8], fill=(222, 226, 230, 255))
    d.rounded_rectangle([ox + lw // 2 - 150, by, ox + lw // 2 + 150, by + 16], 8, fill=(168, 174, 180, 255))
    bbox = canvas.getbbox()
    canvas.crop((bbox[0], bbox[1], bbox[2], min(H, bbox[3]))).save(OUT / dst)


laptop("esg.png", "mock-esg.png")
laptop("sim-sunny-1400.png", "mock-sunny.png", shadow_dark=True)
laptop("sim-rain-2400.png", "mock-rain.png")

# ---------------------------------------------------------------- DO 主圖
fm.fontManager.addfont("C:/Windows/Fonts/msjh.ttc")
fm.fontManager.addfont("C:/Windows/Fonts/msjhbd.ttc")
plt.rcParams["font.family"] = ["Microsoft JhengHei"]
plt.rcParams["axes.unicode_minus"] = False

d = json.loads((A / "do-cycle.json").read_text(encoding="utf8"))
do = np.array(d["do"])
t = np.arange(len(do)) / 60.0
thr = d["threshold"]
mn, mx = d["min"], d["max"]
peak = [p for p in d["tariff"] if p["tier"] == "peak"][0]

# 黎明前 DO 低於閾值的區段（必須開）
below = do < thr
i0 = int(np.argmax(below))
i1 = i0 + int(np.argmax(~below[i0:])) if (~below[i0:]).any() else len(do)
must = (t[i0], t[i1 - 1])


def hm(m):
    return f"{m // 60:02d}:{m % 60:02d}"


fig, ax = plt.subplots(figsize=(12.3, 5.55), dpi=220)
ax.set_facecolor(BG)
ax.axvspan(*must, color=RED, alpha=0.10, lw=0)
ax.axvspan(peak["start"], peak["end"], color=AMBER, alpha=0.14, lw=0)
ax.text(sum(must) / 2, 10.45, "必須開", ha="center", va="top", fontsize=22, color=RED, fontweight="bold")
ax.text((peak["start"] + peak["end"]) / 2, 10.45, "可以關", ha="center", va="top", fontsize=22, color=AMBER, fontweight="bold")
ax.text((peak["start"] + peak["end"]) / 2, 9.55, "尖峰電價", ha="center", va="top", fontsize=16, color=AMBER)
ax.text(sum(must) / 2, 9.55, f"DO < {thr:.1f}", ha="center", va="top", fontsize=16, color=RED)

ax.axhline(thr, color=RED, lw=1.6, ls=(0, (5, 4)))
ax.text(19.0, thr - 0.22, f"安全閾值 {thr:.1f} mg/L", fontsize=16, color=RED, va="top", ha="center")
ax.plot(t, do, color=TEAL, lw=3.6, solid_capstyle="round")
for p, dy, va, dx, ha in [(mn, -0.5, "top", 0.0, "center"), (mx, 0.1, "bottom", -0.45, "right")]:
    x = p["minute"] / 60
    ax.plot([x], [p["value"]], "o", ms=11, color=TEAL, mec=BG, mew=2.5)
    ax.text(x + dx, p["value"] + dy, f"{p['value']:.1f} mg/L  {hm(p['minute'])}", ha=ha, va=va, fontsize=19, color=INK, fontweight="bold")

ax.set_xlim(0, 24)
ax.set_ylim(0, 10.6)
ax.set_xticks(range(0, 25, 3))
ax.set_xticklabels([f"{h:02d}:00" for h in range(0, 25, 3)])
ax.set_yticks([0, 2, 4, 6, 8, 10])
ax.tick_params(colors=MUTED, labelsize=16, length=0, pad=8)
for sp in ax.spines.values():
    sp.set_visible(False)
ax.grid(axis="y", color=GRID, lw=1)
ax.set_axisbelow(True)
ax.set_ylabel("溶氧 DO（mg/L）", color=MUTED, fontsize=16, labelpad=10)
fig.tight_layout(pad=0.3)
fig.savefig(OUT / "do-main.png", facecolor=BG)
json.dump({"mustOn": [round(must[0], 2), round(must[1], 2)]}, open(OUT / "do-main.json", "w"))
print("must-on", hm(int(must[0] * 60)), hm(int(must[1] * 60)))
