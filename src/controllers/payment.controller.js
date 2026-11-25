import { listAllPayments, listCustomerPayments } from "../services/payment.service.js";

export const listMyPayments = async (req, res, next) => {
  try {
    const payments = await listCustomerPayments(req.auth.user);

    res.status(200).json({
      success: true,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
};

export const listAdminPayments = async (req, res, next) => {
  try {
    const payments = await listAllPayments();
    const totalRevenue = payments.reduce(
      (total, payment) => total + (typeof payment.amount === "number" ? payment.amount : 0),
      0,
    );

    res.status(200).json({
      success: true,
      count: payments.length,
      totalRevenue,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
};
