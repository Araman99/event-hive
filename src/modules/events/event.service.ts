import { withTransaction } from '../../db/pool';
import { AppError } from '../../errors/AppError';
import { httpStatus } from '../../utils/httpStatus';
import {
  buildDynamicUpdate,
  countConfirmedBookings,
  countSoldTickets,
  deleteEventById,
  findAllEvents,
  findEventById,
  findEventWithOrganizer,
  insertEvent,
  updateEventById,
} from './event.repository';
import { CreateEventInput, UpdateEventInput } from './event.validation';
import { Event, EventWithOrganizer } from './event.types';

export const createEvent = async (
  input: CreateEventInput,
  organizerId: number
): Promise<Event> => insertEvent(input, organizerId);

export const listEvents = async (search?: string): Promise<Event[]> =>
  findAllEvents(search);

export const getEventById = async (id: number): Promise<EventWithOrganizer> => {
  const row = await findEventWithOrganizer(id);
  if (!row) {
    throw new AppError(httpStatus.NOT_FOUND, 'Event not found');
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    organizer: {
      id: row.organizer_join_id,
      name: row.organizer_join_name,
      email: row.organizer_join_email,
    },
  };
};

/**
 * Updates an event owned by the caller.
 * Check order: 404 (missing) -> 403 (not owner) -> 400 (seat arithmetic).
 */
export const updateEvent = async (
  id: number,
  input: UpdateEventInput,
  userId: number
): Promise<Event> => {
  const existing = await findEventById(id);
  if (!existing) {
    throw new AppError(httpStatus.NOT_FOUND, 'Event not found');
  }

  if (existing.organizer_id !== userId) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'You do not have permission to modify this event'
    );
  }

  const body = input as unknown as Record<string, unknown>;

  return withTransaction(async (client) => {
    const extraAssignments: { column: string; value: unknown }[] = [];

    // Seat adjustment: available_seats = new_total_seats - tickets already sold.
    // When total_seats is absent from the request, available_seats is untouched.
    if (body.total_seats !== undefined) {
      const sold = await countSoldTickets(id, client);
      const newAvailable = Number(body.total_seats) - sold;

      if (newAvailable < 0) {
        throw new AppError(
          httpStatus.BAD_REQUEST,
          'Total seats cannot be less than the number of tickets already sold'
        );
      }

      extraAssignments.push({ column: 'available_seats', value: newAvailable });
    }

    const update = buildDynamicUpdate(body, extraAssignments);
    if (update.setClause.length === 0) {
      throw new AppError(httpStatus.BAD_REQUEST, 'At least one field must be provided');
    }

    return updateEventById(id, update, client);
  });
};

/**
 * Deletes an event owned by the caller.
 * Events with confirmed bookings cannot be deleted; cancelled bookings are
 * removed together with the event via ON DELETE CASCADE.
 */
export const deleteEvent = async (id: number, userId: number): Promise<void> => {
  const existing = await findEventById(id);
  if (!existing) {
    throw new AppError(httpStatus.NOT_FOUND, 'Event not found');
  }

  if (existing.organizer_id !== userId) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      'You do not have permission to delete this event'
    );
  }

  const confirmedBookings = await countConfirmedBookings(id);
  if (confirmedBookings > 0) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Cannot delete an event with confirmed bookings'
    );
  }

  await deleteEventById(id);
};
