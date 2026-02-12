const userService = require("../services/userService");

module.exports.checkUserExists = async (req, res, next) => {
  try {
    const rawUserId = req.params.user_id || req.body.user_id || req.query?.user_id || req.user?.user_id;
    const user_id = parseInt(rawUserId, 10);

    if (isNaN(user_id)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    const user = await userService.getUserById(user_id);

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    req.targetUser = user;
    next();
  } catch (err) {
    next(err);
  }
};