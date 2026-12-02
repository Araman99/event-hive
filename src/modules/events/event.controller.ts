import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { httpStatus } from '../../utils/httpStatus';
import {
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  updateEvent,
} from './event.service';
import { CreateEventInput, ListEventsInput, UpdateEventInput } from './event.validation';

/**
 * POST /api/v1/events
 * Protected, organizer role only. `organizer_id` comes from the JWT.
 */
export const create = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const event = await createEvent(req.body as CreateEventInput, req.user!.id);

    sendSuccess(res, httpStatus.CREATED, 'Event created successfully', event);
  }
);

/**
 * GET /api/v1/events
 * Public. Optional `?search=` matches title or description case-insensitively.
 */
export const list = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { search } = req.query as unknown as ListEventsInput;
    const events = await listEvents(search);

    sendSuccess(res, httpStatus.OK, 'Events retrieved successfully', events);
  }
);

/**
 * GET /api/v1/events/:id
 * Public. Includes the nested organizer object.
 */
export const getById = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    const event = await getEventById(id);

    sendSuccess(res, httpStatus.OK, 'Event retrieved successfully', event);
  }
);

/**
 * PATCH /api/v1/events/:id
 * Protected, owner only.
 */
export const update = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    const event = await updateEvent(id, req.body as UpdateEventInput, req.user!.id);

    sendSuccess(res, httpStatus.OK, 'Event updated successfully', event);
  }
);

/**
 * DELETE /api/v1/events/:id
 * Protected, owner only. Blocked while confirmed bookings exist.
 */
export const remove = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    await deleteEvent(id, req.user!.id);

    sendSuccess(res, httpStatus.OK, 'Event deleted successfully', null);
  }
);
