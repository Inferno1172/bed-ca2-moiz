const userService = require("../services/userService");
const emailService = require("../services/emailService");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

module.exports.createNewUser = async (req, res, next) => {
  try {
    const { username, password, email } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "Missing username or password." });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    try {
      const newUser = await userService.createUser(username, password, email);
      res.status(201).json({
        user_id: newUser.user_id,
        username: newUser.username,
        email: newUser.email,
        points: newUser.points,
      });
    } catch (err) {
      if (err.message === "Username already exists.") {
        return res.status(409).json({ message: err.message });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
};

module.exports.loginUser = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "Missing username or password." });
    }

    const user = await userService.getUserByUsername(username);

    if (!user) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const payload = {
      user_id: user.user_id,
      username: user.username,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "24h",
    });

    res.status(200).json({
      user_id: user.user_id,
      username: user.username,
      email: user.email,
      points: user.points,
      token: token,
      message: "Login successful!",
    });
  } catch (err) {
    next(err);
  }
};

module.exports.readAllUser = async (req, res, next) => {
  try {
    const users = await userService.getAllUsers();
    res.status(200).json(users);
  } catch (err) {
    next(err);
  }
};

module.exports.readUserById = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.user.user_id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    res.status(200).json(user);
  } catch (err) {
    next(err);
  }
};

module.exports.updateUserById = async (req, res, next) => {
  try {
    const user_id = parseInt(req.params.user_id, 10);
    const { username, points } = req.body;

    try {
      const updatedUser = await userService.updateUser(user_id, { username, points });
      res.status(200).json({ user_id, username, points });
    } catch (err) {
      if (err.message === "Username already exists.") {
        return res.status(409).json({ message: err.message });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
};

module.exports.readLeaderboard = async (req, res, next) => {
  try {
    const results = await userService.getLeaderboard();
    const rankedResults = results.map((row, index) => ({
      rank: index + 1,
      username: row.username,
      points: row.points,
    }));
    res.status(200).json(rankedResults);
  } catch (err) {
    next(err);
  }
};

module.exports.resetPassword = async (req, res, next) => {
  try {
    const { token } = req.query;
    const { newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ message: "Token and new password are required." });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    const user = await userService.getUserByResetToken(token);

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset token." });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await userService.updatePassword(user.user_id, hash);

    res.status(200).json({ message: "Password reset successful." });
  } catch (err) {
    next(err);
  }
};

module.exports.requestPasswordReset = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required." });
    }

    const user = await userService.getUserByEmail(email);

    if (!user) {
      return res.status(200).json({ message: "If that email exists, a reset link has been sent." });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const expiry = new Date(Date.now() + 3600000).toISOString(); // 1 hour

    await userService.saveResetToken(email, resetToken, expiry);

    // Call existing email service (assuming it works purely with logic)
    // Note: If emailService depends on DB, it might need check. 
    // Usually it just sends email.
    try {
      await emailService.sendPasswordResetEmail(email, resetToken);
      res.status(200).json({ message: "If that email exists, a reset link has been sent." });
    } catch (error) {
       res.status(500).json({ message: "Error sending email." });
    }

  } catch (err) {
    next(err);
  }
};