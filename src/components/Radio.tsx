import { ConvexProvider, ConvexReactClient } from "convex/react";
import { useState } from "react";
import { useRadio } from "../lib/useRadio";
import Settings from "./Settings";

const convex = new ConvexReactClient(import.meta.env.PUBLIC_CONVEX_URL as string);

export default function RadioApp() {
  return (
    <ConvexProvider client={convex}>
      <Radio />
    </ConvexProvider>
  );
}

function Radio() {
  const r = useRadio();
  const [open, setOpen] = useState(false);
  const { settings, setSettings, strings: t, status, playing, busy, ticker, line } = r;

  return (
    <div className="stage" data-playing={playing}>
      <div className="wash" aria-hidden="true" />
      <header className="topbar">
        <span className="brand">{t.tagline(t.cities[settings.city])}</span>
        <button type="button" className="icon-button" onClick={() => setOpen(true)} aria-label={t.settings}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path
              d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8.1-2.3.1-1.2-.1-1.2 2-1.6-2-3.4-2.4 1a8 8 0 0 0-2-1.2L15.4 3h-3.9l-.4 2.6a8 8 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6-.1 1.2.1 1.2-2 1.6 2 3.4 2.4-1a8 8 0 0 0 2 1.2l.4 2.6h3.9l.4-2.6a8 8 0 0 0 2-1.2l2.4 1 2-3.4-2.1-1.6Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </header>

      <main className="center">
        <button
          type="button"
          className="play"
          data-state={status}
          aria-label={playing || busy ? t.pause : t.play}
          aria-busy={busy}
          onClick={r.toggle}
        >
          <svg className="play-ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="92" filter="url(#rough)" />
          </svg>
          {busy ? (
            <span className="spinner" aria-hidden="true" />
          ) : playing ? (
            <svg viewBox="0 0 24 24" className="play-icon" aria-hidden="true">
              <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="play-icon" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
            </svg>
          )}
        </button>

        <div className="ticker" aria-live="polite">
          {ticker ? (
            <div className="ticker-track" key={ticker}>
              <span>{ticker}</span>
              <span aria-hidden="true">{ticker}</span>
            </div>
          ) : (
            <p className="ticker-empty">{t.play}</p>
          )}
        </div>

        <p className="status-line" data-tone={line?.tone ?? "info"}>
          {line?.text ?? " "}
        </p>
      </main>

      <audio {...r.audioProps} />

      <Settings open={open} settings={settings} onChange={setSettings} onClose={() => setOpen(false)} />

      <svg width="0" height="0" className="defs" aria-hidden="true">
        <filter id="rough">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="6" />
        </filter>
      </svg>
    </div>
  );
}
