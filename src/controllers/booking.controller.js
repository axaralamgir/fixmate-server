import {
  cancelCustomerBooking,
  createCustomerBooking,
  listCustomerBookings,
} from "../services/booking.service.js";
import { validateBookingInput } from "../utils/validate-booking.js";

export const createBooking = async (req, res, next) => {
  try {
    const input = validateBookingInput(req.body);
    const booking = await createCustomerBooking(req.auth.user.id, req.auth.user, input);

    res.status(201).json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

export const listMyBookings = async (req, res, next) => {
  try {
    const bookings = await listCustomerBookings(req.auth.user.id);

    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelMyBooking = async (req, res, next) => {
  try {
    const booking = await cancelCustomerBooking(req.auth.user.id, req.params.id);

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};
