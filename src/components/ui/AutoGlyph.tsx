/** Small side view of the auto-rickshaw, facing right: the site's mark. */
export function AutoGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden>
      <g className="glyph-body">
        <path d="M18 40 C18 20 28 13 44 13 L80 13 C88 13 92 17 94 23 L100 44 L18 44 Z" fill="#25211e" stroke="#f6efe2" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M30 21 H64 V42 H30 Z" fill="#f6efe2" />
        <path d="M70 21 H84 L90 42 H70 Z" fill="#bcd7e6" />
        <circle cx="79" cy="29" r="3.6" fill="#25211e" />
        <path d="M12 44 H104 Q109 44 109 49 V57 Q109 62 104 62 H15 Q11 62 11 58 V48 Q11 44 12 44 Z" fill="#f2c14a" stroke="#25211e" strokeWidth="3" />
        <path d="M12 52 H108" stroke="#3e7d4f" strokeWidth="4" />
        <circle cx="106" cy="48" r="3" fill="#fff8dc" stroke="#25211e" strokeWidth="1.5" />
      </g>
      <g className="glyph-wheel" style={{ transformOrigin: "32px 64px" }}>
        <circle cx="32" cy="64" r="10" fill="#25211e" stroke="#f6efe2" strokeWidth="2" />
        <path d="M32 57 V71 M25 64 H39" stroke="#8a8279" strokeWidth="2.4" />
      </g>
      <g className="glyph-wheel" style={{ transformOrigin: "94px 65px" }}>
        <circle cx="94" cy="65" r="9" fill="#25211e" stroke="#f6efe2" strokeWidth="2" />
        <path d="M94 59 V71 M88 65 H100" stroke="#8a8279" strokeWidth="2.4" />
      </g>
    </svg>
  );
}
