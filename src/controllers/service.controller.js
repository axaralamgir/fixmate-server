import { getPublicService, listPublicServices } from "../services/service.service.js";

export const listServices = async (req, res, next) => {
  try {
    const { category, limit } = req.query;
    const services = await listPublicServices({
      category: typeof category === "string" ? category : "",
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
