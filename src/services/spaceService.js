const supabase = require("../configs/supabase");

class SpaceService {
  // === PLANETS ===
  async getAllPlanets() {
    const { data, error } = await supabase
      .from("Planet")
      .select("*")
      .order("order_index", { ascending: true });
    if (error) throw error;
    return data;
  }

  async getPlanetById(planetId) {
    const { data, error } = await supabase
      .from("Planet")
      .select("*")
      .eq("planet_id", planetId)
      .single();
    if (error && error.code !== "PGRST116") throw error;
    return data;
  }

  async getUserPlanets(userId) {
    const { data, error } = await supabase
      .from("UserPlanet")
      .select(`
        *,
        Planet (
          name, description, image_url, rarity, fuel_required, order_index
        )
      `)
      .eq("user_id", userId);
      
    if (error) throw error;

    // Flatten structure to match old API
    // Sort by order_index manually
    const flattened = data.map(up => {
        // Safe access if Planet is null (shouldn't be)
        const planet = up.Planet || {};
        return {
            ...up,
            name: planet.name,
            description: planet.description,
            image_url: planet.image_url,
            rarity: planet.rarity,
            fuel_required: planet.fuel_required,
            order_index: planet.order_index
        };
    }).sort((a, b) => (a.order_index || 0) - (b.order_index || 0));

    return flattened;
  }

  async checkPlanetDiscovery(userId, planetId) {
    const { data, error } = await supabase
      .from("UserPlanet")
      .select("*")
      .eq("user_id", userId)
      .eq("planet_id", planetId)
      .maybeSingle();

    if (error) throw error;
    return !!data;
  }

  async discoverPlanet(userId, planetId) {
    const { error } = await supabase
      .from("UserPlanet")
      .insert([{ user_id: userId, planet_id: planetId }]);
    if (error) throw error;
  }

  // === UPGRADES ===
  async getSpacecraftUpgrades(category) {
    let query = supabase.from("SpacecraftUpgrade").select("*");
    if (category) query = query.eq("category", category);
    query = query.order("price", { ascending: true });

    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async getUpgradeById(upgradeId) {
    const { data, error } = await supabase
      .from("SpacecraftUpgrade")
      .select("*")
      .eq("upgrade_id", upgradeId)
      .single();
    if (error && error.code !== "PGRST116") throw error;
    return data;
  }

  async getUserUpgrades(userId) {
    const { data, error } = await supabase
      .from("UserUpgrade")
      .select(`
        *,
        SpacecraftUpgrade (*)
      `)
      .eq("user_id", userId)
      .order("purchased_at", { ascending: false });

    if (error) throw error;

    // Flatten
    return data.map(uu => {
        const item = uu.SpacecraftUpgrade || {};
        return {
            user_upgrade_id: uu.user_upgrade_id,
            user_id: uu.user_id,
            upgrade_id: uu.upgrade_id,
            purchased_at: uu.purchased_at,
            is_equipped: uu.is_equipped,
            // Map inner fields to top level
            name: item.name,
            description: item.description,
            category: item.category,
            price: item.price,
            image_url: item.image_url,
            rarity: item.rarity,
            points_multiplier: item.points_multiplier,
            unlock_requirement: item.unlock_requirement
        };
    });
  }

  async addUpgradeToUser(userId, upgradeId) {
    const { error } = await supabase
      .from("UserUpgrade")
      .insert([{ user_id: userId, upgrade_id: upgradeId }]);
    if (error) throw error;
  }

  async toggleUpgradeEquipped(userId, upgradeId, isEquipped) {
    const { data, error } = await supabase
      .from("UserUpgrade")
      .update({ is_equipped: isEquipped })
      .eq("user_id", userId)
      .eq("upgrade_id", upgradeId)
      .select();

    if (error) throw error;
    return data && data.length > 0;
  }

  // === ACHIEVEMENTS ===
  async getAllAchievements() {
    const { data, error } = await supabase
      .from("SpaceAchievement")
      .select("*")
      .order("requirement_value", { ascending: true });
    if (error) throw error;
    return data;
  }

  async getUserAchievements(userId) {
    const { data, error } = await supabase
      .from("UserAchievement")
      .select(`
        *,
        SpaceAchievement (*)
      `)
      .eq("user_id", userId)
      .order("earned_at", { ascending: false });

    if (error) throw error;

    return data.map(ua => ({
      ...ua,
      name: ua.SpaceAchievement?.name,
      description: ua.SpaceAchievement?.description,
      icon: ua.SpaceAchievement?.icon,
      reward_points: ua.SpaceAchievement?.reward_points
    }));
  }

  // === STATS & LOGIC ===
  async getUserStats(userId) {
    // User Points
    const { data: user, error: uError } = await supabase.from("Users").select("points").eq("user_id", userId).single();
    if (uError) throw uError;

    // Planets
    const { count: planetsCount, error: pError } = await supabase.from("UserPlanet").select("*", { count: 'exact', head: true }).eq("user_id", userId);
    if (pError) throw pError;

    // Challenges
    const { count: challengesCount, error: cError } = await supabase.from("UserCompletion").select("*", { count: 'exact', head: true }).eq("user_id", userId);
    if (cError) throw cError;

    // Upgrades
    const { count: upgradesCount, error: upError } = await supabase.from("UserUpgrade").select("*", { count: 'exact', head: true }).eq("user_id", userId);
    if (upError) throw upError;

    return {
      user_id: userId,
      points: user.points,
      planets_discovered: planetsCount,
      challenges_completed: challengesCount,
      upgrades_owned: upgradesCount
    };
  }

  async getEligibleAchievements(userStats) {
    // 1. Get all achievements
    const all = await this.getAllAchievements();
    
    // 2. Get user's earned achievements
    const earned = await this.getUserAchievements(userStats.user_id);
    const earnedIds = earned.map(e => e.achievement_id);

    // 3. Filter eligible but unearned
    return all.filter(a => {
      if (earnedIds.includes(a.achievement_id)) return false;

      switch (a.requirement_type) {
        case 'planets': return userStats.planets_discovered >= a.requirement_value;
        case 'points': return userStats.points >= a.requirement_value;
        case 'challenges': return userStats.challenges_completed >= a.requirement_value;
        case 'upgrades': return userStats.upgrades_owned >= a.requirement_value;
        default: return false;
      }
    });
  }

  async awardAchievement(userId, achievementId) {
    const { error } = await supabase
      .from("UserAchievement")
      .insert([{ user_id: userId, achievement_id: achievementId }]);
    
    // Ignore duplicate entry error 23505
    if (error && error.code !== '23505') throw error;
  }
}

module.exports = new SpaceService();
