/*
 * CCTV 두 대가 같은 장면을 찍은 모습. 왼쪽 화면은 손과 차 문이 보이고, 오른쪽 화면은 기둥에 가려 보이지 않습니다.
 * 관제 화면처럼 회색조로만 그려 밝은 화면, 어두운 화면, 인쇄본에서 같은 모습입니다.
 */
function Car() {
  return (
    <g>
      <ellipse cx="184" cy="186" rx="140" ry="9" fill="#3b4148" />
      <path
        d="M56,168 L56,147 Q57,135 73,131 L122,124 L150,97 Q156,91 168,91 L232,91 Q244,91 252,98 L279,122 L300,126 Q311,128 311,140 L311,168 Z"
        fill="#cdd2d7"
      />
      <path d="M56,150 L311,150 L311,168 L56,168 Z" fill="#b3bac1" />
      {/* 열린 문 자리와 좌석 */}
      <path d="M158,99 L199,99 L199,162 L149,162 L146,127 Z" fill="#23282d" />
      <path d="M170,122 Q170,116 176,116 L187,116 Q193,116 193,122 L193,158 L166,158 Z" fill="#474f57" />
      {/* 뒷문 */}
      <path d="M206,99 L230,99 Q240,99 246,104 L264,122 L206,122 Z" fill="#4f5860" />
      <path d="M203,95 L203,164" stroke="#8d959d" strokeWidth="1.5" />
      <rect x="211" y="131" width="13" height="3" rx="1.5" fill="#7f8890" />
      <path d="M124,124 L149,101 L145,125 Z" fill="#4f5860" />
      <path d="M58,140 L70,137 L70,145 L58,147 Z" fill="#eef1f3" />
      <path d="M302,132 L311,134 L311,144 L302,143 Z" fill="#8d959d" />
      {[104, 264].map(x => (
        <g key={x}>
          <circle cx={x} cy="168" r="19" fill="#24292e" />
          <circle cx={x} cy="168" r="9" fill="#9aa2aa" />
        </g>
      ))}
      {/* 앞으로 열린 문 */}
      <path d="M150,102 L148,128 L120,142 L126,112 Z" fill="#6c757e" stroke="#dfe3e7" strokeWidth="3" strokeLinejoin="round" />
      <path d="M148,127 L148,163 L120,184 L120,141 Z" fill="#dfe3e7" />
      <path d="M124,152 L132,148 L132,151 L124,155 Z" fill="#59626b" />
    </g>
  );
}

function Person({ x = 0 }: { x?: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="83" y="138" width="10" height="52" rx="4" fill="#22272c" />
      <rect x="95" y="138" width="10" height="52" rx="4" fill="#2a3036" />
      <path d="M80,108 Q80,95 94,95 Q108,95 108,108 L108,146 L80,146 Z" fill="#39414a" />
      <circle cx="94" cy="81" r="11.5" fill="#e4e7ea" />
      <path d="M82.5,80 Q83,69 94,69 Q105,69 105.5,79 Q99,75 94,75 Q87,75 82.5,80 Z" fill="#22272c" />
      <path d="M102,106 L114,130 L125,150" fill="none" stroke="#39414a" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="126" cy="152" r="4.6" fill="#e4e7ea" />
    </g>
  );
}

export function CctvScene({ hidden, label }: { hidden?: boolean; label: string }) {
  return (
    <svg className="cctv" viewBox="0 0 340 214" role="img" aria-label={label}>
      <rect width="340" height="214" fill="#7a828a" />
      <rect width="340" height="22" fill="#626a72" />
      <rect y="134" width="340" height="80" fill="#535b63" />
      <path d="M14,214 L30,214 L86,134 L78,134 Z M304,214 L320,214 L268,134 L260,134 Z" fill="#969ea6" />
      {hidden ? (
        <g>
          <g transform="translate(340 0) scale(-1 1)">
            <Car />
            <Person x={-10} />
          </g>
          {/* 주차장 기둥 */}
          <rect x="186" width="78" height="214" fill="#aab1b8" />
          <rect x="250" width="14" height="214" fill="#929aa2" />
          <g>
            <rect x="186" y="150" width="78" height="30" fill="#d9dde1" />
            <path d="M186,150 L200,150 L186,166 Z M214,150 L230,150 L203,180 L187,180 Z M244,150 L260,150 L233,180 L217,180 Z M264,158 L264,174 L258,180 L244,180 Z" fill="#2b3036" />
          </g>
          <rect x="172" y="92" width="80" height="102" fill="none" stroke="#f0b04a" strokeWidth="2.5" strokeDasharray="7 5" />
        </g>
      ) : (
        <g>
          <Car />
          <Person />
          <rect x="108" y="92" width="50" height="100" fill="none" stroke="#5fd3a4" strokeWidth="2.5" />
        </g>
      )}
      <g fill="#ffffff" fontSize="12" fontWeight="600">
        <text x="10" y="16">{hidden ? "CAM 2" : "CAM 1"}</text>
        <text x="330" y="16" textAnchor="end">14:02:31</text>
      </g>
    </svg>
  );
}
