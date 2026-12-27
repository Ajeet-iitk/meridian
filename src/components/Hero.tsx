import { CheckIcon } from './Icons';

const POINTS = [
  'No sign-up, no accounts',
  'Private — your plan stays in your browser',
  'Free and open source',
];

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow hero-eyebrow">
          <span className="eyebrow-line" aria-hidden="true" />
          Global meeting planner
        </p>
        <h1 className="hero-title" id="hero-title">
          <span className="hero-title-line">Find a time</span>
          <span className="hero-title-line">
            that works{' '}
            <span className="hero-em">
              everywhere.
              <svg
                className="hero-scribble"
                viewBox="0 0 320 22"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M4 15C56 6 112 5 162 9c50 4 98 8 154 1"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </span>
        </h1>
      </div>

      <div className="hero-aside">
        <p className="lede">
          No more mental math or 3&nbsp;a.m. calls. Line up your team&rsquo;s day, spot the hours
          that overlap, and send an invite everyone can actually make.
        </p>
        <ul className="hero-points" aria-label="Highlights">
          {POINTS.map((point) => (
            <li key={point}>
              <span className="point-mark" aria-hidden="true">
                <CheckIcon />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
