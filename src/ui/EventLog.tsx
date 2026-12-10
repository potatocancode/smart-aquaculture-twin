import { useEffect, useRef } from 'react';
import { HotkeyHint } from './HotkeyHint';
import { useStore } from './simStore';

export function EventLog() {
  const s = useStore();
  const ref = useRef<HTMLOListElement>(null);
  const n = s.events.length;
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [n]);
  return (
    <section className="eventlog">
      <div className="eventlog-head">
        <h3>事件日誌 <small>{n} 筆</small></h3>
        <HotkeyHint show={s.hint} />
      </div>
      <ol ref={ref}>
        {s.events.map((e) => (
          <li key={e.id} className={`ev ev-${e.kind}`}>{e.text}</li>
        ))}
        {n === 0 && <li className="ev ev-empty">按下「播放」或空白鍵開始模擬</li>}
      </ol>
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
