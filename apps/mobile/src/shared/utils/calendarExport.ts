/**
 * Calendar export utilities for activity plans.
 * Generates Google Calendar links and .ics file content for activities.
 */

export interface CalendarEvent {
  title: string;
  description?: string;
  location?: string;
  startTime: string; // ISO
  endTime?: string; // ISO
}

/**
 * Generate a Google Calendar URL for an activity.
 * Opens Google Calendar with the event pre-filled.
 */
export function buildGoogleCalendarUrl(event: CalendarEvent): string {
  const start = new Date(event.startTime).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const end = event.endTime
    ? new Date(event.endTime).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    : new Date(new Date(event.startTime).getTime() + 2 * 60 * 60 * 1000)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
  });

  if (event.description) params.set('details', event.description);
  if (event.location) params.set('location', event.location);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generate .ics file content for an activity.
 * Can be saved and opened by any calendar app.
 */
export function buildIcsContent(event: CalendarEvent): string {
  const start = new Date(event.startTime).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const end = event.endTime
    ? new Date(event.endTime).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    : new Date(new Date(event.startTime).getTime() + 2 * 60 * 60 * 1000)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');

  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}@extroly`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EXTROLY//Activity Plan//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcs(event.title)}`,
  ];

  if (event.description) lines.push(`DESCRIPTION:${escapeIcs(event.description)}`);
  if (event.location) lines.push(`LOCATION:${escapeIcs(event.location)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');

  return lines.join('\r\n');
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}
