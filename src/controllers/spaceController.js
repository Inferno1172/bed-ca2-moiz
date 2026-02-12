const spaceService = require("../services/spaceService");
const userService = require("../services/userService");
const { getNextPlanet, calculatePointsMultiplier, awardPoints } = require("../utils/gameMechanics");

// === HELPER ===
// Checking achievements logic moved to Service but we need to call it where appropriate
// We can wrap it here or in service. 
// Ideally "SpaceService" should handle "checkAndAwardAchievements".
async function checkSpaceAchievements(userId) {
  try {
    const userStats = await spaceService.getUserStats(userId);
    const achievements = await spaceService.getEligibleAchievements(userStats);

    if (achievements.length === 0) return;

    // Get current user again to be safe for updates
    const user = await userService.getUserById(userId);
    let bonusPoints = 0;

    for (const achievement of achievements) {
       await spaceService.awardAchievement(userId, achievement.achievement_id);
       bonusPoints += achievement.reward_points || 0;
    }

    if (bonusPoints > 0) {
       await userService.updateUser(userId, { points: user.points + bonusPoints });
    }
  } catch (err) {
    console.error("Error checking achievements:", err);
  }
}

// === CONTROLLER METHODS ===

module.exports.getUserJourney = async (req, res, next) => {
  try {
    const user = req.targetUser; // From middleware
    const allPlanets = await spaceService.getAllPlanets();
    const discoveredPlanets = await spaceService.getUserPlanets(user.user_id);
    
    // Calculate fuel/points dynamic
    // Note: User points are treated as fuel
    const nextPlanet = getNextPlanet(discoveredPlanets, allPlanets);

    res.status(200).json({
      user: {
        user_id: user.user_id,
        username: user.username,
        fuel: user.points
      },
      discoveredPlanets,
      next_planet: nextPlanet,
      can_discover_next: nextPlanet ? user.points >= nextPlanet.fuel_required : false,
      total_planets: allPlanets.length,
      discovery_progress: `${discoveredPlanets.length}/${allPlanets.length}`
    });
  } catch (err) {
    next(err);
  }
};

module.exports.discoverPlanet = async (req, res, next) => {
  try {
    const user_id = req.user.user_id;
    const { planet_id } = req.body;

    // Check discovery
    const hasDiscovered = await spaceService.checkPlanetDiscovery(user_id, planet_id);
    if (hasDiscovered) {
      return res.status(409).json({ message: "Planet already discovered!" });
    }

    // Get Planet
    const planet = await spaceService.getPlanetById(planet_id);
    if (!planet) return res.status(404).json({ message: "Planet not found." });

    const user = req.targetUser; // From middleware

    if (user.points < planet.fuel_required) {
       return res.status(400).json({
         message: "Not enough fuel!",
         required: planet.fuel_required,
         current: user.points
       });
    }

    // Record Discovery
    await spaceService.discoverPlanet(user_id, planet_id);

    // Calculate Reward
    const upgrades = await spaceService.getUserUpgrades(user_id);
    const multiplier = calculatePointsMultiplier(upgrades);
    const finalReward = awardPoints(planet.discovery_reward, multiplier);
    const newPoints = user.points - planet.fuel_required + finalReward;

    // Update User
    await userService.updateUser(user_id, { points: newPoints });

    // Check Achievements
    await checkSpaceAchievements(user_id);

    res.status(201).json({
      message: `Discovered ${planet.name}!`,
      planet,
      bonus_reward: finalReward,
      new_fuel_total: newPoints
    });

  } catch (err) {
    next(err);
  }
};

module.exports.getSpacecraftShop = async (req, res, next) => {
  try {
    const { category } = req.query;
    const user_id = req.user ? req.user.user_id : null;

    const upgrades = await spaceService.getSpacecraftUpgrades(category);

    if (!user_id) return res.status(200).json(upgrades); // Logic from old controller

    // Start of logic requiring user context
    // We need to fetch discovered planets count for unlock requirement
    const userStats = await spaceService.getUserStats(user_id);
    const planetsDiscovered = userStats.planets_discovered;

    const ownedUpgrades = await spaceService.getUserUpgrades(user_id);
    const ownedIds = ownedUpgrades.map(u => u.upgrade_id);

    const shopItems = upgrades.map(u => ({
      ...u,
      is_owned: ownedIds.includes(u.upgrade_id),
      is_locked: planetsDiscovered < u.unlock_requirement,
      unlock_progress: `${planetsDiscovered}/${u.unlock_requirement}`
    }));

    res.status(200).json(shopItems);
  } catch (err) {
    next(err);
  }
};

module.exports.purchaseUpgrade = async (req, res, next) => {
  try {
    const user_id = req.user.user_id;
    const { upgrade_id } = req.body;

    const upgrade = await spaceService.getUpgradeById(upgrade_id);
    if (!upgrade) return res.status(404).json({ message: "Upgrade not found" }); // Handled implicitly usually

    const user = req.targetUser;

    // Check unlocking
    // We need planets count
    const userStats = await spaceService.getUserStats(user_id);
    
    if (userStats.planets_discovered < upgrade.unlock_requirement) {
       return res.status(403).json({
         message: "Upgrade locked!",
         required_planets: upgrade.unlock_requirement,
         current_planets: userStats.planets_discovered
       });
    }

    if (user.points < upgrade.price) {
      return res.status(400).json({
        message: "Not enough fuel!",
        required: upgrade.price,
        current: user.points
      });
    }

    // Purchase
    const newPoints = user.points - upgrade.price;
    await userService.updateUser(user_id, { points: newPoints });

    await spaceService.addUpgradeToUser(user_id, upgrade_id);

    await checkSpaceAchievements(user_id);

    res.status(201).json({
      message: "Upgrade purchased!",
      upgrade: upgrade.name,
      cost: upgrade.price,
      remaining_fuel: newPoints
    });

  } catch (err) {
    if (err.code === "23505") {
       return res.status(400).json({ message: "You already own this upgrade." });
    }
    next(err);
  }
};

module.exports.getUserSpacecraft = async (req, res, next) => {
  try {
    const user_id = parseInt(req.params.user_id);
    const upgrades = await spaceService.getUserUpgrades(user_id);
    const multiplier = calculatePointsMultiplier(upgrades);

    const grouped = {
      engine: upgrades.filter(u => u.category === "engine"),
      hull: upgrades.filter(u => u.category === "hull"),
      cosmetic: upgrades.filter(u => u.category === "cosmetic"),
      special: upgrades.filter(u => u.category === "special")
    };

    res.status(200).json({
      upgrades: grouped,
      total_upgrades: upgrades.length,
      points_multiplier: multiplier.toFixed(2) + "x",
      equipped_count: upgrades.filter(u => u.is_equipped).length
    });
  } catch (err) {
    next(err);
  }
};

module.exports.toggleUpgradeEquipped = async (req, res, next) => {
  try {
    const user_id = req.user.user_id;
    const { upgrade_id, is_equipped } = req.body;

    const success = await spaceService.toggleUpgradeEquipped(user_id, upgrade_id, is_equipped);
    
    if (!success) {
      return res.status(404).json({ message: "Upgrade not found." });
    }

    res.status(200).json({
      message: is_equipped ? "Upgrade equipped!" : "Upgrade unequipped!"
    });
  } catch (err) {
    next(err);
  }
};

module.exports.getUserAchievements = async (req, res, next) => {
  try {
    const user_id = parseInt(req.params.user_id);
    const earned = await spaceService.getUserAchievements(user_id);
    const all = await spaceService.getAllAchievements();

    const earnedIds = earned.map(e => e.achievement_id);

    const achievements = all.map(a => ({
      ...a,
      is_earned: earnedIds.includes(a.achievement_id),
      earned_at: earned.find(e => e.achievement_id === a.achievement_id)?.earned_at
    }));

    res.status(200).json({
      achievements,
      earned_count: earned.length,
      total_count: all.length,
      completion: `${earned.length}/${all.length}`
    });
  } catch (err) {
    next(err);
  }
};