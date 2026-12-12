/**
 * Lightweight decorative "spatial" illustration: inline SVG and CSS only (no WebGL, no video, no images),
 * so it costs nothing on mobile and respects reduced-motion through the site's global rule.
 */
export function XrHeroVisual() {
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[26rem]">
      <div className="absolute inset-6 rounded-full bg-[radial-gradient(circle_at_30%_30%,rgba(61,117,245,0.22),transparent_60%),radial-gradient(circle_at_70%_70%,rgba(109,76,240,0.18),transparent_60%)] blur-2xl" />
      <svg viewBox="0 0 400 400" className="relative h-full w-full">
        <defs>
          <linearGradient id="xr-g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0a9dfc" /><stop offset="0.55" stopColor="#244dd8" /><stop offset="1" stopColor="#6d4cf0" /></linearGradient>
          <linearGradient id="xr-g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="1" stopColor="#eaf0ff" stopOpacity="0.85" /></linearGradient>
        </defs>
        {/* floor grid in perspective */}
        <g stroke="#cfd7e4" strokeWidth="1" opacity="0.8">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <line key={`h${i}`} x1={60 - i * 6} y1={300 + i * 12} x2={340 + i * 6} y2={300 + i * 12} />)}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <line key={`v${i}`} x1={80 + i * 30} y1="300" x2={44 + i * 39} y2="372" />)}
        </g>
        {/* wireframe cube */}
        <g className="xr-float" fill="none" stroke="url(#xr-g1)" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M200 92 L282 136 L282 226 L200 270 L118 226 L118 136 Z" fill="url(#xr-g2)" />
          <path d="M118 136 L200 180 L282 136 M200 180 L200 270" />
          <path d="M159 114 L241 158 M241 114 L159 158" strokeOpacity="0.35" strokeWidth="1.5" />
        </g>
        {/* orbit and nodes */}
        <ellipse cx="200" cy="182" rx="168" ry="56" fill="none" stroke="#244dd8" strokeOpacity="0.25" strokeDasharray="4 8" className="xr-spin" style={{ transformOrigin: "200px 182px" }} />
        <circle cx="40" cy="190" r="7" fill="#0a9dfc" className="xr-pulse" />
        <circle cx="362" cy="168" r="6" fill="#6d4cf0" className="xr-pulse" style={{ animationDelay: "1.2s" }} />
        <circle cx="300" cy="232" r="4.5" fill="#244dd8" className="xr-pulse" style={{ animationDelay: "0.6s" }} />
        {/* AR marker brackets */}
        <g stroke="#101b35" strokeOpacity="0.55" strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M96 70 h-22 v22" /><path d="M304 70 h22 v22" /><path d="M96 300 h-22 v-22" /><path d="M304 300 h22 v-22" />
        </g>
      </svg>
    </div>
  );
}
