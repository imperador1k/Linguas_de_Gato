export function ChatCat({ talking, listening, className = 'size-24 shrink-0 sm:size-32' }: { talking?: boolean; listening?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true" className={className} data-milo={talking ? 'talking' : listening ? 'listening' : 'idle'}>
      <circle cx="80" cy="82" r="73" fill="currentColor" className="text-brand" opacity=".13" />
      <g className="milo-head" stroke="#402a25" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M37 83 C6 0 149 0 124 83" fill="none" strokeWidth="9" />
        <path d="M29 79 Q22 55 27 26 Q31 17 58 45 Q79 38 102 45 Q126 17 133 26 Q139 54 131 79 Q154 138 80 140 Q6 138 29 79Z" fill="#ef9961" />
        <path d="M35 58 L34 36 L51 51 M109 51 L126 36 L125 58" fill="#c85e4a" stroke="none" />
        <path d="M78 46 L80 60 M65 48 L69 56 M94 48 L90 56" stroke="#ad5132" />
        <path d="M27 104 Q52 111 64 92 Q79 70 95 92 Q109 110 133 104 Q123 138 80 138 Q37 138 27 104" fill="#fff1d9" stroke="none" />
        <g fill="#402a25" stroke="none">
          {[55,105].map(x => <ellipse className="milo-eye" key={x} cx={x} cy="81" rx="5" ry={listening ? 9 : 7} />)}
          <path d="M73 94 Q80 91 87 94 Q84 101 80 101 Q76 101 73 94" />
        </g>
        {talking ? <ellipse cx="80" cy="112" rx="9" ry="7" fill="#a54e46" className="milo-mouth" />
          : <path d="M66 105 Q73 115 80 102 Q87 115 94 105" fill="none" />}
        <g fill="#497771">
          <rect x="14" y="71" width="17" height="39" rx="8" />
          <rect x="129" y="71" width="17" height="39" rx="8" />
          <path d="M138 108 Q137 127 103 124" fill="none" />
          <rect x="96" y="119" width="15" height="9" rx="4" />
        </g>
      </g>
    </svg>
  );
}
