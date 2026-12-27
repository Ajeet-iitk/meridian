import { getBrowserTimeZone } from '../lib/cities';
import { useNow } from '../hooks/useNow';
import { formatTime } from '../lib/time';
import { ArrowUpRightIcon, GitHubIcon, LogoMark } from './Icons';

const REPO_URL = 'https://github.com/Ajeet-iitk/meridian';

function LocalClock() {
  const now = useNow(1000);
  const timeZone = getBrowserTimeZone();
  return (
    <div className="local-clock" aria-label={`Your local time: ${formatTime(now, timeZone)}`}>
      <span className="live-dot" aria-hidden="true" />
      <span className="local-clock-label">Your time</span>
      <span className="local-clock-time">{formatTime(now, timeZone)}</span>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header" id="top">
      <a className="brand" href="#top" aria-label="Meridian — back to top">
        <LogoMark className="brand-mark" />
        <span className="brand-word">meridian</span>
      </a>

      <nav className="site-nav" aria-label="Primary">
        <a className="nav-link nav-link--active" href="#planner">
          Planner
        </a>
        <a className="nav-link" href="#how-it-works">
          How it works
        </a>
        <a
          className="nav-link nav-link--github"
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Meridian on GitHub"
        >
          <GitHubIcon />
          <span className="nav-github-label">GitHub</span>
          <ArrowUpRightIcon className="nav-github-arrow" />
        </a>
      </nav>

      <LocalClock />
    </header>
  );
}
