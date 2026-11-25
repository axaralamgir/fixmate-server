import {
  createTechnicianService,
  deleteTechnicianService,
  getPublicService,
  getTechnicianService,
  listPublicServices,
  listServicesForAdmin,
  listTechnicianServices,
  setServiceApproval,
  setTechnicianAvailability,
  updateTechnicianService,
} from "../services/service.service.js";
import { normalizePublicServiceQuery } from "../utils/query.js";
import { revalidateServicesCache } from "../utils/revalidate.js";
import {
  validateApprovalInput,
  validateAvailabilityInput,
  validateServiceInput,
  validateStatusFilter,
} from "../utils/validate-service.js";

export const listServices = async (req, res, next) => {
  try {
    const { limit } = req.query;
    const services = await listPublicServices({
      ...normalizePublicServiceQuery(req.query),
      limit: typeof limit === "string" ? limit : undefined,
    });

    res.status(200).json({
      success: true,
      count: services.length,
      data: services,
    });
  } catch (error) {
    next(error);
  }
};

export const getService = async (req, res, next) => {
  try {
    const service = await getPublicService(req.params.id);

    res.status(200).json({
      success: true,
      data: service,
    });
  } catch (error) {
    next(error);
  }
};

export const createService = async (req, res, next) => {
  try {
    const input = validateServiceInput(req.body);
    const service = await createTechnicianService(req.auth.user.id, input, req.auth.user);

    res.status(201).json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

export const listMyServices = async (req, res, next) => {
  try {
    const services = await listTechnicianServices(req.auth.user.id);

    res.status(200).json({
      success: true,
      count: services.length,
      data: services,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyService = async (req, res, next) => {
  try {
    const service = await getTechnicianService(req.auth.user.id, req.params.id);

    res.status(200).json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

export const updateMyService = async (req, res, next) => {
  try {
    const input = validateServiceInput(req.body);
    const service = await updateTechnicianService(
      req.auth.user.id,
      req.params.id,
      input,
      req.auth.user,
    );
    await revalidateServicesCache();

    res.status(200).json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

export const setMyServiceAvailability = async (req, res, next) => {
  try {
    const isAvailable = validateAvailabilityInput(req.body);
    const service = await setTechnicianAvailability(
      req.auth.user.id,
      req.params.id,
      isAvailable,
    );
    await revalidateServicesCache();

    res.status(200).json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};

export const deleteMyService = async (req, res, next) => {
  try {
    await deleteTechnicianService(req.auth.user.id, req.params.id);
    await revalidateServicesCache();

    res.status(200).json({ success: true, message: "Service deleted." });
  } catch (error) {
    next(error);
  }
};

export const listAdminServices = async (req, res, next) => {
  try {
    const status = validateStatusFilter(
      typeof req.query.status === "string" ? req.query.status : "",
    );
    const services = await listServicesForAdmin(status);

    res.status(200).json({
      success: true,
      count: services.length,
      filter: status,
      data: services,
    });
  } catch (error) {
    next(error);
  }
};

export const updateServiceApproval = async (req, res, next) => {
  try {
    const status = validateApprovalInput(req.body);
    const service = await setServiceApproval(req.params.id, status);
    await revalidateServicesCache();

    res.status(200).json({ success: true, data: service });
  } catch (error) {
    next(error);
  }
};
