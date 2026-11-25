import { listAdminUsers, updateUserRole } from "../services/admin.service.js";
import { safeAdminLimit } from "../utils/query.js";
import { validateRoleInput } from "../utils/validate-user.js";

export const listUsers = async (req, res, next) => {
  try {
    // Default 50, max 100 — see safeAdminLimit in utils/query.js.
    const limit = safeAdminLimit(req.query.limit);
    const users = await listAdminUsers(limit);

    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

export const updateRole = async (req, res, next) => {
  try {
    const role = validateRoleInput(req.body);
    const user = await updateUserRole(req.params.id, role, req.auth.user.id);

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};
