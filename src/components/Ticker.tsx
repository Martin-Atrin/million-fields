import { RadioTower } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

type Props = { text: string | null; fallback: string; live: boolean };

/**
 * One rolling line with the current topic. Static and wrapped under prefers-reduced-motion.
 * The loop time follows the text length, so the text always moves at the `--ticker-pace` token (px/s).
 */
export default function Ticker({ text, fallback, live }: Props) {
  const track = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const pace = parseFloat(getComputedStyle(el).getPropertyValue("--ticker-pace")) || 40;
    // One loop moves the track by half its width (one copy of the text plus the gap).
    const distance = el.scrollWidth / 2;
    el.style.setProperty("--ticker-duration", `${Math.max(distance / pace, 8).toFixed(1)}s`);
  }, [text]);

  return (
    <div className="ticker" data-live={live}>
      <RadioTower className="ticker-icon" aria-hidden="true" />
      <div className="ticker-window" aria-live="polite">
        {text ? (
          <div className="ticker-track" key={text} ref={track}>
            <span>{text}</span>
            <span aria-hidden="true">{text}</span>
          </div>
        ) : (
          <p className="ticker-empty">{fallback}</p>
        )}
      </div>
    </div>
  );
}
