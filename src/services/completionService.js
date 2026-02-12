const supabase = require("../configs/supabase");
const spaceService = require("./spaceService"); // We need this service to calculate multiplier
const { awardPoints, calculatePointsMultiplier } = require("../utils/gameMechanics");

class CompletionService {
  async createCompletion(userId, challengeId, details) {
    // 1. Get Challenge Points
    const { data: challenge, error: cError } = await supabase
      .from("WellnessChallenge")
      .select("points")
      .eq("challenge_id", challengeId)
      .single();

    if (cError || !challenge) {
      if (!challenge || cError.code === "PGRST116") return { challengeNotFound: true };
      throw cError;
    }

    // 2. Insert Completion
    const { data: completion, error: iError } = await supabase
      .from("UserCompletion")
      .insert([{ user_id: userId, challenge_id: challengeId, details }])
      .select()
      .single();

    if (iError) throw iError;

    // 3. Get User Upgrades for Multiplier
    const upgrades = await spaceService.getUserUpgrades(userId);
    const multiplier = calculatePointsMultiplier(upgrades);
    
    // 4. Award Points
    const finalPoints = awardPoints(challenge.points, multiplier);

    // 5. Update User Points
    const { data: user, error: uError } = await supabase
      .from("Users")
      .select("points")
      .eq("user_id", userId)
      .single();
      
    if (uError) throw uError;

    const newPoints = (user.points || 0) + finalPoints;

    const { error: updateError } = await supabase
      .from("Users")
      .update({ points: newPoints })
      .eq("user_id", userId);

    if (updateError) throw updateError;

    return completion;
  }

  async getCompletionsByChallenge(challengeId) {
    const { data, error } = await supabase
      .from("UserCompletion")
      .select("user_id, details")
      .eq("challenge_id", challengeId);
      
    if (error) throw error;
    return data;
  }

  async getCompletionsByUser(userId, challengeId) {
    const { data, error } = await supabase
      .from("UserCompletion")
      .select("completion_id, details")
      .eq("user_id", userId)
      .eq("challenge_id", challengeId)
      .order("completion_id", { ascending: false });
      
    if (error) throw error;
    return data;
  }
}

module.exports = new CompletionService();
