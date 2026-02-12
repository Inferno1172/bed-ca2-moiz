const spaceService = require("../services/spaceService");

module.exports.checkUpgradeOwnership = async (req, res, next) => {
  try {
    const user_id = req.user.user_id;
    const { upgrade_id } = req.body;

    // 1. Verify Upgrade Exists
    const upgrade = await spaceService.getUpgradeById(upgrade_id);
    if (!upgrade) {
      return res.status(404).json({ message: "Upgrade not found." });
    }

    // 2. Check if user already owns it
    const userUpgrades = await spaceService.getUserUpgrades(user_id);
    const alreadyOwned = userUpgrades.some(u => u.upgrade_id === upgrade_id);

    if (alreadyOwned) {
      return res.status(409).json({ message: `Upgrade (${upgrade.name}) already owned.` });
    }

    next();
  } catch (err) {
    next(err);
  }
};