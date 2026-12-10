const KEYS: [string, string][] = [
  ['Space', '播放 / 暫停'],
  ['1–4', '情境'],
  ['R', '重設'],
  ['F', '全螢幕'],
  ['← →', '倍速'],
  ['P', '參數'],
  ['H', '隱藏']
];

export function HotkeyHint({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="hotkeys">
      {KEYS.map(([k, v]) => (
        <div key={k}><kbd>{k}</kbd><span>{v}</span></div>
      ))}
    </div>
  );
}
