/** 畫布 / 圖表用的顏色（與 CSS 變數保持一致） */
export const COLORS = {
  A: '#e0a84a',
  B: '#a9a2ff',
  C: '#5ff0c2',
  threshold: '#ff5a6e',
  grid: 'rgba(190,240,225,0.07)',
  axis: '#9dbdb5',
  tier: {
    peak: 'rgba(255,77,94,0.13)',
    semi: 'rgba(245,165,36,0.08)',
    off: 'rgba(80,160,255,0.06)',
  },
  tierText: {
    peak: 'rgba(255,120,130,0.9)',
    semi: 'rgba(245,190,90,0.8)',
    off: 'rgba(130,180,255,0.75)',
  },
} as const;

export const FONT = '"Noto Sans TC", system-ui, sans-serif';
/** 數字字型：窄體等寬數字，像儀表讀數 */
export const MONO = '"Barlow Condensed", "Noto Sans TC", sans-serif';
