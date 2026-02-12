const challengeService = require("../services/challengeService");

module.exports.checkChallengeOwnership = async (req, res, next) => {
  try {
    const challenge_id = parseInt(req.params.challenge_id);
    const user_id = req.user ? req.user.user_id : null;

    if (isNaN(challenge_id) || !user_id) {
      return res.status(400).json({ message: "Invalid challenge or user ID." });
    }

    const challenge = await challengeService.getChallengeById(challenge_id);

    if (!challenge) {
      return res.status(404).json({ message: "Challenge not found." });
    }

    if (challenge.creator_id !== user_id) {
      return res.status(403).json({ message: "Forbidden: Not the challenge creator." });
    }

    next();
  } catch (err) {
    next(err);
  }
};