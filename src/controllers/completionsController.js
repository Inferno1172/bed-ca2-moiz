const completionService = require("../services/completionService");

module.exports.createCompletion = async (req, res, next) => {
  try {
    const challenge_id = parseInt(req.params.challenge_id);
    const details = req.body.details;

    const result = await completionService.createCompletion(req.user.user_id, challenge_id, details);

    if (result.challengeNotFound) {
      return res.status(404).json({ message: "Challenge not found." });
    }

    res.status(201).json({
      completion_id: result.completion_id,
      challenge_id: result.challenge_id,
      user_id: result.user_id,
      details: result.details
    });
  } catch (err) {
    next(err);
  }
};

module.exports.getCompletions = async (req, res, next) => {
  try {
    const challenge_id = parseInt(req.params.challenge_id);
    const results = await completionService.getCompletionsByChallenge(challenge_id);

    if (!results || results.length === 0) {
      return res.status(404).json({ message: "No attempts found for this challenge." });
    }

    res.status(200).json(results);
  } catch (err) {
    next(err);
  }
};

module.exports.getUserCompletions = async (req, res, next) => {
  try {
    const challenge_id = parseInt(req.params.challenge_id);
    const results = await completionService.getCompletionsByUser(req.user.user_id, challenge_id);

    if (!results || results.length === 0) {
      return res.status(404).json({ message: "No attempts found for this challenge by you." });
    }

    res.status(200).json(results);
  } catch (err) {
    next(err);
  }
};