import { RadioTower } from "lucide-react";

type Props = { text: string | null; fallback: string; live: boolean };

/** One rolling line with the current topic. Static and wrapped under prefers-reduced-motion. */
export default function Ticker({ text, fallback, live }: Props) {
  return (
    <div className="ticker" data-live={live}>
      <RadioTower className="ticker-icon" aria-hidden="true" />
      <div className="ticker-window" aria-live="polite">
        {text ? (
          <div className="ticker-track" key={text}>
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
