import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { idParamSchema, validate } from '../../middleware/validate';
import { cancel, create, list } from './booking.controller';
import { createBookingSchema } from './booking.validation';

const bookingRouter = Router();

bookingRouter.post('/', authenticate, validate({ body: createBookingSchema }), create);

bookingRouter.get('/', authenticate, list);

bookingRouter.patch(
  '/:id/cancel',
  authenticate,
  validate({ params: idParamSchema }),
  cancel
);

export { bookingRouter };
