import { updateProfile } from "../services/profile.service.js";
import { validateProfileInput } from "../utils/validate-user.js";

export const updateMyProfile = async (req, res, next) => {
  try {
    const input = validateProfileInput(req.body);
    const user = await updateProfile(req.auth.user.id, input);

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};
