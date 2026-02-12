const challengeService = require("../services/challengeService");

module.exports.createNewChallenge = async (req, res, next) => {
  try {
    const { description, points } = req.body;
    
    if (points > 50) {
      return res.status(400).json({ message: "Points cannot exceed 50." });
    }

    const newChallenge = await challengeService.createChallenge(req.user.user_id, description, points);
    
    res.status(201).json({
       challenge_id: newChallenge.challenge_id,
       description: newChallenge.description,
       creator_id: newChallenge.creator_id,
       points: newChallenge.points
    });
  } catch (err) {
    next(err);
  }
};

module.exports.readAllChallenges = async (req, res, next) => {
  try {
    const challenges = await challengeService.getAllChallenges();
    res.status(200).json(challenges);
  } catch (err) {
    next(err);
  }
};

module.exports.updateChallenge = async (req, res, next) => {
  try {
    const challenge_id = parseInt(req.params.challenge_id);
    const { description, points } = req.body;

    if (points > 50) {
      return res.status(400).json({ message: "Points cannot exceed 50." });
    }

    const updated = await challengeService.updateChallenge(challenge_id, req.user.user_id, {
      description, points
    });

    res.status(200).json({
      challenge_id: updated.challenge_id,
      description: updated.description,
      creator_id: updated.creator_id,
      points: updated.points
    });
  } catch (err) {
    // If no row updated (might be wrong creator), how to handle? 
    // Supabase update returns empty array if no match. 
    // Service returns data. 
    // If service returns null/empty, we can 404/403.
    // Assuming service throws or returns object.
    next(err);
  }
};

module.exports.deleteChallenge = async (req, res, next) => {
  try {
    const challenge_id = parseInt(req.params.challenge_id);
    await challengeService.deleteChallenge(challenge_id);
    res.sendStatus(204);
  } catch (err) {
    next(err);
  }
};