import "./hero-craft-copy.css";

const PACING_LETTERS = Array.from("pacing");

export function HeroCraftCopy() {
  return (
    <p className="studio-hero-description" data-page-enter>
      I edit short-form videos and motion graphics that hold attention —{" "}
      <span className="craft-word craft-hooks" tabIndex={0}>
        hooks
      </span>
      ,{" "}
      <span className="craft-word craft-pacing" tabIndex={0}>
        {PACING_LETTERS.map((char, index) => {
          const offset = (index - (PACING_LETTERS.length - 1) / 2) * 1.1;
          return (
            <span
              key={`${char}-${index}`}
              className="craft-pacing-char"
              style={{ ["--char-shift" as string]: `${offset.toFixed(2)}px` }}
            >
              {char}
            </span>
          );
        })}
      </span>
      ,{" "}
      <span className="craft-word craft-captions" tabIndex={0}>
        <span className="craft-captions-text">captions</span>
        <span className="craft-captions-bar" aria-hidden="true" />
      </span>{" "}
      and{" "}
      <span className="craft-word craft-sound" tabIndex={0}>
        <span>sound design</span>
        <span className="craft-eq" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      </span>
      , done for you.
    </p>
  );
}
