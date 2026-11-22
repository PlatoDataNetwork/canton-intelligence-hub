import { useId } from "react";

/**
 * Site brand mark: the lime orb (same artwork as the browser tab icon) plus the
 * CantonSignals wordmark. The orb pulses slowly on opacity/glow only, so its
 * shape never changes.
 */
/** The orb artwork on its own (no wordmark), for spots like the header voucher button. */
export function BrandOrb({ size = 26, className = "brand-orb" }: { size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const clip = `bm-clip-${uid}`;
  const glow = `bm-glow-${uid}`;
  const angles = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5];

  return (
      <svg
        className={className}
        viewBox="0 0 512 512"
        width={size}
        height={size}
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id={clip}>
            <circle cx="256" cy="256" r="240" />
          </clipPath>
          <radialGradient id={glow} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#e6ff6a" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#e6ff6a" stopOpacity="0.06" />
          </radialGradient>
        </defs>
        <circle cx="256" cy="256" r="240" fill={`url(#${glow})`} />
        <g clipPath={`url(#${clip})`} className="brand-orb-petals">
          {angles.map((a) => (
            <ellipse
              key={a}
              cx="256"
              cy="256"
              rx="72"
              ry="224"
              fill="#e6ff6a"
              fillOpacity="0.3"
              transform={`rotate(${a} 256 256)`}
            />
          ))}
        </g>
      </svg>
  );
}

export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <span className="brand-mark notranslate" translate="no">
      <BrandOrb size={size} />
      <span className="brand-name">
        <b>Canton</b>
        <i>Signals</i>
      </span>
    </span>
  );
}
