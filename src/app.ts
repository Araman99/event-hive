import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/errorHandler";
import { notFound } from "./middleware/notFound";
import { authRouter } from "./modules/auth/auth.route";
import { bookingRouter } from "./modules/bookings/booking.route";
import { eventRouter } from "./modules/events/event.route";
import { httpStatus } from "./utils/httpStatus";

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

app.get("/", (_req, res) => {
  res.status(httpStatus.OK).json({
    success: true,
    message: "Event & Ticket Booking Platform API",
    data: null,
  });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/events", eventRouter);
app.use("/api/v1/bookings", bookingRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
