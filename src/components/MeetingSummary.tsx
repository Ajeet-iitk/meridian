import type { City } from '../lib/cities';
import { getCityTone, getCountryCode } from '../lib/cities';
import { formatDurationShort, statusShortLabel } from '../lib/invite';
import type { MeetingDetails } from '../lib/planner';
import { formatDateShort, formatDayOffset } from '../lib/time';
import { CheckIcon, CloseIcon, CopyIcon, LinkIcon, SparkleIcon } from './Icons';

export interface CopyFeedback {
  target: 'invite' | 'link' | null;
  ok: boolean;
}

interface MeetingSummaryProps {
  details: MeetingDetails | null;
  anchor: City;
  date: string;
  isOptimal: boolean;
  copy: CopyFeedback;
  onCopyInvite: () => void;
  onCopyLink: () => void;
  onUseBest: () => void;
}

export function MeetingSummary({
  details,
  anchor,
  date,
  isOptimal,
  copy,
  onCopyInvite,
  onCopyLink,
  onUseBest,
}: MeetingSummaryProps) {
  const anchorDetail = details?.cities[0];
  if (!details || !anchorDetail) {
    return (
      <section className="summary-card summary-card--empty" aria-label="Your invite">
        <p className="eyebrow eyebrow--ink">Your invite</p>
        <h2 className="empty-card-title">Nothing to schedule — yet.</h2>
        <p className="empty-card-text">
          There is no valid meeting time on this date. Pick another day and your invite will
          appear here.
        </p>
      </section>
    );
  }

  const durationMinutes = Math.round((details.endMs - details.startMs) / 60_000);
  const inviteActive = copy.target === 'invite';
  const linkActive = copy.target === 'link';
  const inviteCopied = inviteActive && copy.ok;
  const linkCopied = linkActive && copy.ok;
  const feedbackText = copy.target
    ? copy.ok
      ? `${copy.target === 'invite' ? 'Invite' : 'Link'} copied to clipboard.`
      : 'Copy failed. Please select and copy the text manually.'
    : '';

  return (
    <section className="summary-card" aria-labelledby="summary-eyebrow">
      <div className="summary-head">
        <div>
          <p className="eyebrow eyebrow--ink" id="summary-eyebrow">
            Your invite
          </p>
          <div
            className="summary-time"
            aria-label={`${anchorDetail.startTime} to ${anchorDetail.endTime}, ${anchor.name} time`}
          >
            <span>{anchorDetail.startTime}</span>
            <span className="summary-arrow" aria-hidden="true">
              →
            </span>
            <span>{anchorDetail.endTime}</span>
          </div>
          <p className="summary-sub">
            {anchor.name} time
            <span className="dot-sep" aria-hidden="true">
              ·
            </span>
            {formatDateShort(date)} {date.slice(0, 4)}
            <span className="dot-sep" aria-hidden="true">
              ·
            </span>
            {formatDurationShort(durationMinutes)}
          </p>
        </div>

        <div className="summary-badge-slot">
          {isOptimal ? (
            <span className="chip chip--best">
              <SparkleIcon />
              Best match
            </span>
          ) : (
            <button type="button" className="use-best-button" onClick={onUseBest}>
              <SparkleIcon />
              Use best time
            </button>
          )}
        </div>
      </div>

      <ul className="summary-list" aria-label="Local times for each city">
        {details.cities.map((entry) => (
          <li className={`summary-row summary-row--${entry.status}`} key={entry.city.id}>
            <span
              className={`city-stamp tone-${getCityTone(entry.city.id)}`}
              aria-hidden="true"
            >
              {getCountryCode(entry.city.flag)}
            </span>

            <div className="summary-city">
              <div className="summary-city-head">
                <span className="summary-city-name">{entry.city.name}</span>
                {entry.startDayOffset !== 0 ? (
                  <span className="day-pill">{formatDayOffset(entry.startDayOffset)}</span>
                ) : null}
              </div>
              <span className="summary-city-date">{entry.startDateLabel}</span>
            </div>

            <div className="summary-local">
              <span className="summary-local-time">
                <span>{entry.startTime}</span>
                <span className="local-dash" aria-hidden="true">
                  –
                </span>
                <span>{entry.endTime}</span>
                {entry.endsNextDay ? (
                  <span className="next-day" title="Ends the next day">
                    +1d
                  </span>
                ) : null}
              </span>
              <span
                className={`status-pill status-pill--${entry.status}`}
                title={`${entry.workSlots} of ${entry.neededSlots} half-hour slots fall inside work hours`}
              >
                <span className="status-dot" aria-hidden="true" />
                {statusShortLabel(entry.status)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="summary-actions">
        <button
          type="button"
          className={`btn btn--primary${inviteCopied ? ' is-copied' : ''}`}
          onClick={onCopyInvite}
        >
          {inviteActive ? (
            copy.ok ? (
              <CheckIcon />
            ) : (
              <CloseIcon />
            )
          ) : (
            <CopyIcon />
          )}
          {inviteActive ? (copy.ok ? 'Invite copied!' : 'Copy failed') : 'Copy invite'}
        </button>
        <button
          type="button"
          className={`btn btn--outline${linkCopied ? ' is-copied' : ''}`}
          onClick={onCopyLink}
        >
          {linkCopied ? <CheckIcon /> : <LinkIcon />}
          {linkActive ? (copy.ok ? 'Link copied!' : 'Copy failed') : 'Copy link'}
        </button>
      </div>

      <p className="summary-footnote">
        The invite lists every local time, date and a link back to this exact plan.
      </p>
      <span className="sr-only" role="status" aria-live="polite">
        {feedbackText}
      </span>
    </section>
  );
}
