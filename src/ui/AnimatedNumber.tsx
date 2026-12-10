import { useEffect, useRef, useState } from 'react';

/** 數字跳動動畫：數值變化時以 easeOut 補間 */
export function AnimatedNumber({ value, digits = 0, duration = 450 }: { value: number; digits?: number; duration?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const shownRef = useRef(value);
  useEffect(() => {
    from.current = shownRef.current;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      const v = from.current + (value - from.current) * e;
      shownRef.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{shown.toLocaleString('zh-TW', { minimumFractionDigits: digits, maximumFractionDigits: digits })}</>;
}
