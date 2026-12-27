import { ArrowUpRightIcon, GitHubIcon, LogoMark } from './Icons';

const REPO_URL = 'https://github.com/Ajeet-iitk/meridian';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-about">
          <a className="brand brand--footer" href="#top" aria-label="Meridian — back to top">
            <LogoMark className="brand-mark" />
            <span className="brand-word">meridian</span>
          </a>
          <p>
            For teams that live in different time zones. No accounts, no tracking, no
            server-side storage — your plan stays in your browser.
          </p>
        </div>

        <div className="footer-links">
          <a className="footer-link" href="#planner">
            Open the planner
          </a>
          <a className="footer-link" href="#how-it-works">
            How it works
          </a>
          <a className="footer-link" href={REPO_URL} target="_blank" rel="noreferrer">
            <GitHubIcon />
            Source on GitHub
            <ArrowUpRightIcon />
          </a>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Meridian · MIT License</span>
        <span className="footer-note">Times follow your browser&rsquo;s IANA time-zone database.</span>
      </div>
    </footer>
  );
}
