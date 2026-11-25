/** Returns the authenticated identity assembled from the verified JWT + DB user. */
export const getMe = (req, res) => {
  res.status(200).json({
    success: true,
    user: req.auth.user,
  });
};
