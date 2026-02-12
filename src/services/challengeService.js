const supabase = require("../configs/supabase");

class ChallengeService {
  async createChallenge(creatorId, description, points) {
    const { data, error } = await supabase
      .from("WellnessChallenge")
      .insert([{ creator_id: creatorId, description, points }])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getAllChallenges() {
    // Supabase doesn't support complex JOIN + COUNT like SQL easily without Views or RPC.
    // However, we can do it with separate queries or client data joining if dataset is small.
    // Or simpler: just get challenges and count completions separately or ignore count if not strictly needed (but it was in SQL).
    // The previous SQL was:
    // SELECT wc.*, COUNT(uc.completion_id) AS total_completions ... GROUP BY wc.challenge_id;
    
    // Efficient way in Supabase JS: .select('*, total_completions:UserCompletion(count)')?
    // UserCompletion(count) works if relation is set up correctly.
    // Assuming 'UserCompletion' has FK 'challenge_id'
    
    const { data, error } = await supabase
      .from("WellnessChallenge")
      .select("*, UserCompletion(count)");
      
    if (error) throw error;

    // Transform result to match old format
    return data.map(c => ({
      ...c,
      total_completions: c.UserCompletion[0]?.count || 0
    }));
  }

  async updateChallenge(challengeId, creatorId, updates) {
    const { data, error } = await supabase
      .from("WellnessChallenge")
      .update(updates)
      .eq("challenge_id", challengeId)
      .eq("creator_id", creatorId) // Security check
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteChallenge(challengeId) {
    // Supabase cascades if configured on DB level.
    // The model manually deleted UserCompletion first.
    // I should do the same to be safe.
    
    const { error: compError } = await supabase
      .from("UserCompletion")
      .delete()
      .eq("challenge_id", challengeId);
      
    if (compError) throw compError;

    const { error } = await supabase
      .from("WellnessChallenge")
      .delete()
      .eq("challenge_id", challengeId);
      
    if (error) throw error;
  }

  async getChallengeById(challengeId) {
    const { data, error } = await supabase
      .from("WellnessChallenge")
      .select("*")
      .eq("challenge_id", challengeId)
      .single();
      
    if (error && error.code !== "PGRST116") throw error;
    return data;
  }
}

module.exports = new ChallengeService();
