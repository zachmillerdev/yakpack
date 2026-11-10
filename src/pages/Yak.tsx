/** The Yak Pack mascot: a shaggy yak, face on. Decorative, so hidden from screen readers. */
export default function Yak({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 112" aria-hidden="true" focusable="false">
      {/* Horns */}
      <path d="M33 37 C 16 34 6 22 11 6 C 15 19 24 26 38 28 Z" fill="#e9dfcf" stroke="#b9a68c" strokeWidth="1.2" />
      <path d="M87 37 C 104 34 114 22 109 6 C 105 19 96 26 82 28 Z" fill="#e9dfcf" stroke="#b9a68c" strokeWidth="1.2" />
      {/* Ears */}
      <ellipse cx="25" cy="47" rx="10" ry="5" transform="rotate(-18 25 47)" fill="#5a3d2a" />
      <ellipse cx="95" cy="47" rx="10" ry="5" transform="rotate(18 95 47)" fill="#5a3d2a" />
      {/* Head */}
      <path d="M36 30 Q60 17 84 30 Q97 50 91 77 Q85 101 60 103 Q35 101 29 77 Q23 50 36 30 Z" fill="#6b4a33" />
      {/* Shaggy chin */}
      <path d="M38 94 L44 108 L51 98 L60 111 L69 98 L76 108 L82 94 Z" fill="#4a3324" />
      {/* Fringe over the eyes */}
      <path
        d="M33 35 Q60 20 87 35 L86 51 L80 45 L74 53 L67 46 L60 54 L53 46 L46 53 L40 45 L34 51 Z"
        fill="#3b281c"
      />
      {/* Eyes */}
      <circle cx="47" cy="60" r="3.4" fill="#1b120c" />
      <circle cx="73" cy="60" r="3.4" fill="#1b120c" />
      <circle cx="48.2" cy="58.8" r="1" fill="#fff" />
      <circle cx="74.2" cy="58.8" r="1" fill="#fff" />
      {/* Muzzle */}
      <ellipse cx="60" cy="85" rx="18" ry="13" fill="#9a7a60" />
      <ellipse cx="53" cy="85" rx="3" ry="2.2" fill="#2b1d14" />
      <ellipse cx="67" cy="85" rx="3" ry="2.2" fill="#2b1d14" />
    </svg>
  );
}
