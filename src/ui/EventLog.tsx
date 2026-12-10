import { useLayoutEffect, useRef } from 'react';
import { HotkeyHint } from './HotkeyHint';
import { useStore } from './simStore';

/**
 * 事件日誌：清單高度對齊到「整筆」事件，頂端不會出現被切一半的文字。
 * 做法：從最新一筆往回累加高度，只保留放得下的整數筆數作為可視高度，再捲到底。
 * 提示卡排在日誌下方（不覆蓋文字），出現或消失時重新計算可視高度。
 */
export function EventLog() {
  const s = useStore();
  const bodyRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLOListElement>(null);
  const n = s.events.length;
  const toastIds = s.toasts.map((t) => t.id).join(',');
  useLayoutEffect(() => {
    const body = bodyRef.current, ol = ref.current;
    if (!body || !ol) return;
    ol.style.height = '0px';
    const avail = body.clientHeight - (ol.nextElementSibling as HTMLElement).offsetHeight;
    const items = Array.from(ol.children) as HTMLElement[];
    const cs = getComputedStyle(ol);
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    let h = pad;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      const step = it.offsetHeight + parseFloat(getComputedStyle(it).marginBottom);
      if (h + step > avail) break;
      h += step;
    }
    ol.style.height = `${Math.min(h, ol.scrollHeight)}px`;
    ol.scrollTop = ol.scrollHeight;
  }, [n, toastIds]);
  return (
    <section className="eventlog">
      <div className="eventlog-head">
        <h3>事件日誌 <small>{n} 筆</small></h3>
        <HotkeyHint show={s.hint} />
      </div>
      <div className="eventlog-body" ref={bodyRef}>
        <ol ref={ref}>
          {s.events.map((e) => (
            <li key={e.id} className={`ev ev-${e.kind}`}>{e.text}</li>
          ))}
          {n === 0 && <li className="ev ev-empty">按下「播放」或空白鍵開始模擬</li>}
        </ol>
        <Toasts />
      </div>
    </section>
  );
}

export function Toasts() {
  const s = useStore();
  return (
    <div className="toasts" aria-live="polite">
      {s.toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} onClick={() => s.dismissToast(t.id)}>
          {t.text.split('｜').map((part, i) => (i === 0 ? <b key={i}>{part}</b> : <span key={i}>{part}</span>))}
        </div>
      ))}
    </div>
  );
}
