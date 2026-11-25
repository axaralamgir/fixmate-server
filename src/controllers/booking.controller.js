import {
  cancelCustomerBooking,
  createCustomerBooking,
  listAdminBookings as listAdminBookingsService,
  listCustomerBookings,
  listTechnicianBookings as listTechnicianBookingsService,
} from "../services/booking.service.js";
import {
  validateBookingInput,
  validateBookingStatusFilter,
} from "../utils/validate-booking.js";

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

export const listTechnicianBookings = async (req, res, next) => {
  try {
    const status = validateBookingStatusFilter(req.query.status);
    const bookings = await listTechnicianBookingsService(req.auth.user.id, status);

    res.status(200).json({
      success: true,
      count: bookings.length,
      filter: status,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

export const listAdminBookings = async (req, res, next) => {
  try {
    const status = validateBookingStatusFilter(req.query.status);
    const bookings = await listAdminBookingsService(status);

    res.status(200).json({
      success: true,
      count: bookings.length,
      filter: status,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};
