import type { MeetingDetails } from './planner';
import { formatDayOffset, formatMinuteOfDay } from './time';

export function statusLabel(status: 'work' | 'partial' | 'off'): string {
  if (status === 'work') return 'in work hours';
  if (status === 'partial') return 'partly in work hours';
  return 'outside work hours';
}

export function statusShortLabel(status: 'work' | 'partial' | 'off'): string {
  if (status === 'work') return 'Work hours';
  if (status === 'partial') return 'Partly free';
  return 'Off hours';
}

/**
 * Ready-to-paste meeting summary for email, Slack or a calendar note.
 * All times are local to each participant and use a 24-hour clock.
 */
export function buildInviteText(details: MeetingDetails, url: string): string {
  const anchor = details.cities[0];
  if (!anchor) return '';

  const anchorRange = `${anchor.startTime}–${anchor.endTime}`;
  const lines: string[] = [];
  lines.push('Meridian · Meeting time');
  lines.push(`${anchor.startDateLabel} · ${anchorRange} ${anchor.city.name} time (anchor)`);
  lines.push('');

  for (const entry of details.cities) {
    const offset = formatDayOffset(entry.startDayOffset);
    const datePart = offset ? `${entry.startDateLabel} (${offset})` : entry.startDateLabel;
    const endNote = entry.endsNextDay ? ' (+1 day)' : '';
    lines.push(
      `• ${entry.city.name} — ${entry.startTime}–${entry.endTime}${endNote}, ${datePart} · ${statusLabel(entry.status)}`,
    );
  }

  lines.push('');
  lines.push(`Open in Meridian: ${url}`);
  return lines.join('\n');
}

export function formatDurationShort(durationMinutes: number): string {
  if (durationMinutes < 60) return `${durationMinutes}m`;
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export function formatWorkHours(workStart: number, workEnd: number): string {
  return `${formatMinuteOfDay(workStart)}–${formatMinuteOfDay(workEnd)}`;
}
