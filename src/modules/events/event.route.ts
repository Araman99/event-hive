import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { idParamSchema, validate } from '../../middleware/validate';
import { create, getById, list, remove, update } from './event.controller';
import {
  createEventSchema,
  listEventsSchema,
  updateEventSchema,
} from './event.validation';

const eventRouter = Router();

eventRouter.post(
  '/',
  authenticate,
  authorize('organizer'),
  validate({ body: createEventSchema }),
  create
);

eventRouter.get('/', validate({ query: listEventsSchema }), list);

eventRouter.get('/:id', validate({ params: idParamSchema }), getById);

eventRouter.patch(
  '/:id',
  authenticate,
  validate({ params: idParamSchema, body: updateEventSchema }),
  update
);

eventRouter.delete(
  '/:id',
  authenticate,
  validate({ params: idParamSchema }),
  remove
);

export { eventRouter };
