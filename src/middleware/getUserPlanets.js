const spaceService = require("../services/spaceService");

module.exports.getUserPlanets = async (req, res, next) => {
  try {
    const user_id =
      req.targetUser?.user_id ||
      req.user?.user_id ||
      req.params?.user_id ||
      req.body?.user_id ||
      req.query?.user_id;

    if (!user_id) {
      req.planets = [];
      return next();
    }

    const planets = await spaceService.getUserPlanets(user_id);
    req.planets = planets || [];
    next();
  } catch (err) {
    next(err);
  }
};