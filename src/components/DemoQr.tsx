type Props = { heading: string };

/** Demo-only QR code to the live site, in a thick Ink frame. Shown on wide screens only (see app.css). */
export default function DemoQr({ heading }: Props) {
  return (
    <aside className="demo-qr" aria-label={heading}>
      <p className="demo-qr-head">{heading}</p>
      <img className="demo-qr-code" src="/qr-million-fields.svg" alt="QR code: million-fields.pages.dev" />
      <p className="demo-qr-url">million-fields.pages.dev</p>
    </aside>
  );
}
