// The only place that turns reason codes into user-facing text.
import { MAX_MINUTES } from '../core/availability.js';
import { hhmm } from './format.js';

export function messageFor(result, room) {
  switch (result.reasonCode) {
    case 'AVAILABLE': return `Available — ${room.name} is free at this time.`;
    case 'OVERLAP': return `Unavailable — overlaps an existing booking ${hhmm(result.conflict.start)}–${hhmm(result.conflict.end)}.`;
    case 'ROOM_BLOCKED': return `Unavailable — ${room.name} is blocked and cannot be booked.`;
    case 'END_BEFORE_START': return 'End time must be after start time.';
    case 'IN_PAST': return 'Start time must be later than the current time.';
    case 'TOO_LONG': return `Maximum booking length is ${MAX_MINUTES} minutes.`;
    case 'INVALID_INPUT': return 'Please fill in a valid date, start and end time.';
    case 'INVALID_ATTENDEES': return 'Number of attendees must be a whole number of at least 1.';
    case 'NO_ROOM': return 'Please choose a room first.';
    case 'BAD_BOOKING_DATA': return `Unavailable — booking data for ${room.name} could not be read. Please contact the administrator.`;
    default: return 'Something went wrong. Please try again.';
  }
}
