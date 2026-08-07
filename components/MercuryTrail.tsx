/**
 * The trail the collapsed emblem leaves behind.
 *
 * Once the hero narrative ends the WebGL simulation stops, but the material
 * should not simply vanish — the same metal continues down the page as one
 * unbroken run, passing behind headings and between listings. This is plain
 * SVG: cheap enough to sit under the whole page without costing a frame, and it
 * keeps working when the simulation never starts at all.
 *
 * It is decorative and inert: aria-hidden, pointer-events none, and always
 * behind content in the stacking order.
 */
export default function MercuryTrail() {
  return (
    <div className="trail" aria-hidden>
      <svg
        className="trail__svg"
        viewBox="0 0 400 2400"
        preserveAspectRatio="none"
        focusable="false"
      >
        <defs>
          <linearGradient id="brm-mercury-body" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1c1f22" />
            <stop offset="22%" stopColor="#8f969d" />
            <stop offset="38%" stopColor="#eef0f2" />
            <stop offset="52%" stopColor="#767d84" />
            <stop offset="70%" stopColor="#c9ced3" />
            <stop offset="100%" stopColor="#141618" />
          </linearGradient>
          <linearGradient id="brm-mercury-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="18%" stopColor="#fff" stopOpacity="1" />
            <stop offset="78%" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="brm-mercury-mask">
            <rect x="0" y="0" width="400" height="2400" fill="url(#brm-mercury-fade)" />
          </mask>
        </defs>

        <g mask="url(#brm-mercury-mask)">
          {/* The main run: a heavy stream that wanders as it descends. */}
          <path
            className="trail__stream"
            d="M206 0
               C 206 120, 176 180, 178 268
               C 180 356, 224 404, 222 496
               C 220 588, 168 632, 172 730
               C 176 828, 232 872, 228 970
               C 224 1068, 170 1112, 174 1214
               C 178 1316, 230 1358, 226 1462
               C 222 1566, 172 1608, 176 1714
               C 180 1820, 226 1860, 222 1968
               C 218 2076, 182 2120, 186 2240
               C 188 2320, 196 2360, 196 2400"
            fill="none"
            stroke="url(#brm-mercury-body)"
            strokeWidth="13"
            strokeLinecap="round"
          />
          {/* A thinner companion that splits away and rejoins. */}
          <path
            className="trail__thread"
            d="M204 140
               C 236 232, 268 300, 262 392
               C 256 484, 214 520, 216 604
               C 218 688, 262 720, 256 812
               C 250 904, 206 936, 210 1024"
            fill="none"
            stroke="url(#brm-mercury-body)"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.72"
          />
          {/* Beads that have pinched off the main run. */}
          <ellipse className="trail__bead" cx="238" cy="642" rx="7" ry="9" fill="url(#brm-mercury-body)" />
          <ellipse className="trail__bead" cx="160" cy="1156" rx="5" ry="7" fill="url(#brm-mercury-body)" />
          <ellipse className="trail__bead" cx="244" cy="1690" rx="6" ry="8" fill="url(#brm-mercury-body)" />
          <ellipse className="trail__bead" cx="166" cy="2060" rx="4" ry="6" fill="url(#brm-mercury-body)" />
        </g>
      </svg>
    </div>
  );
}
