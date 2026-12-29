type CharacterMood =
  | "idle"
  | "email"
  | "password-hidden"
  | "password-visible"
  | "loading"
  | "error"
  | "signup"
  | "forgot";

interface Props {
  mood: CharacterMood;
}

export default function CharacterScene({ mood }: Props) {
  const pupilOffset = mood === "email" || mood === "signup" || mood === "password-visible"
    ? 3
    : mood === "password-hidden"
      ? -2
      : 0;

  function renderFace(x: number, y: number, scale = 1) {
    return (
      <g transform={`translate(${x} ${y}) scale(${scale})`} className="auth-scene-face">
        {mood === "password-hidden" ? (
          <g fill="none" stroke="#27203a" strokeLinecap="round" strokeWidth="3">
            <path d="M-19 1q9 9 18 0" />
            <path d="M2 1q9 9 18 0" />
          </g>
        ) : (
          <g transform={`translate(${pupilOffset} 0)`}>
            <ellipse cx="-10" cy="0" rx="7" ry="9" fill="#fff" />
            <ellipse cx="10" cy="0" rx="7" ry="9" fill="#fff" />
            <circle cx="-8" cy="2" r="3.5" fill="#211a31" />
            <circle cx="12" cy="2" r="3.5" fill="#211a31" />
            <circle cx="-9" cy="0" r="1.2" fill="#fff" />
            <circle cx="11" cy="0" r="1.2" fill="#fff" />
          </g>
        )}
        {mood === "loading" ? (
          <ellipse cx="0" cy="23" rx="5" ry="7" fill="#302344" />
        ) : mood === "error" ? (
          <path d="M-10 25q10-10 20 0" fill="none" stroke="#302344" strokeLinecap="round" strokeWidth="3" />
        ) : (
          <path d="M-11 19q11 14 22 0" fill="none" stroke="#302344" strokeLinecap="round" strokeWidth="3" />
        )}
      </g>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 310"
      className={`auth-scene auth-scene--${mood} h-full w-full max-w-[430px] overflow-visible`}
    >
      <defs>
        <linearGradient id="auth-purple" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#a98aff" />
          <stop offset="1" stopColor="#6330d6" />
        </linearGradient>
        <linearGradient id="auth-charcoal" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#55505f" />
          <stop offset="1" stopColor="#18151f" />
        </linearGradient>
        <linearGradient id="auth-yellow" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#ffe58a" />
          <stop offset="1" stopColor="#f5ae16" />
        </linearGradient>
        <linearGradient id="auth-orange" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#ffc084" />
          <stop offset="1" stopColor="#ef6a2c" />
        </linearGradient>
        <radialGradient id="auth-glow">
          <stop stopColor="#b7a0ff" stopOpacity=".42" />
          <stop offset="1" stopColor="#b7a0ff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="210" cy="283" rx="174" ry="22" fill="#7051bd" opacity=".11" />
      <ellipse cx="210" cy="205" rx="166" ry="125" fill="url(#auth-glow)" />
      <circle cx="65" cy="112" r="4" fill="#b99fff" opacity=".8" />
      <circle cx="350" cy="120" r="5" fill="#d2c3ff" />
      <circle cx="321" cy="74" r="3" fill="#b99fff" opacity=".75" />

      <g className="auth-scene-character auth-scene-character--purple">
        <path d="M49 261V114q0-22 22-22h47q22 0 22 22v147z" fill="url(#auth-purple)" />
        <path d="M61 116q0-12 12-12h42" fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity=".38" strokeWidth="5" />
        {renderFace(95, 151, 0.88)}
      </g>

      <g className="auth-scene-character auth-scene-character--black">
        <path d="M145 261V160q0-18 18-18h54q18 0 18 18v101z" fill="url(#auth-charcoal)" />
        <path d="M158 161q0-8 9-8h45" fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity=".2" strokeWidth="4" />
        {renderFace(190, 190, 0.8)}
      </g>

      <g className="auth-scene-character auth-scene-character--yellow">
        <path d="M249 261v-46a47 47 0 0 1 94 0v46z" fill="url(#auth-yellow)" />
        <path d="M263 215a33 33 0 0 1 34-33" fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity=".48" strokeWidth="5" />
        {renderFace(296, 220, 0.76)}
      </g>

      <g className="auth-scene-character auth-scene-character--orange">
        <path d="M111 278a54 54 0 0 1 108 0z" fill="url(#auth-orange)" />
        <ellipse cx="139" cy="246" rx="8" ry="12" fill="#fff" opacity=".16" />
        {renderFace(165, 250, 0.78)}
      </g>
    </svg>
  );
}
