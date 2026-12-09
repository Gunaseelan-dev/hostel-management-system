const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Student = require('../models/Student');
const config = require('../config/env');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });

/**
 * POST /api/auth/register
 * Public student registration. Always enforces role = 'student'.
 * Automatically links an existing Student profile if email matches.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const matchingStudent = await Student.findOne({ email: normalizedEmail });

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: 'student',
      studentProfile: matchingStudent ? matchingStudent._id : null,
    });

    if (matchingStudent && !matchingStudent.user) {
      matchingStudent.user = user._id;
      await matchingStudent.save();
    }

    const token = signToken(user);
    return res.status(201).json({
      message: 'Student account registered successfully',
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/bootstrap-admin
 * Creates the initial admin user only when zero admin accounts exist.
 */
const bootstrapAdmin = async (req, res, next) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount > 0) {
      return res.status(403).json({
        message: 'Initial admin already exists. Please ask an existing admin to create new admins.',
      });
    }

    const { name, email, password } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const admin = await User.create({
      name,
      email,
      password,
      role: 'admin',
    });

    const token = signToken(admin);
    return res.status(201).json({
      message: 'Initial admin created successfully',
      token,
      user: admin.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/admins
 * Admin-only endpoint to create additional admin accounts.
 */
const createAdmin = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const admin = await User.create({
      name,
      email,
      password,
      role: 'admin',
    });

    return res.status(201).json({
      message: 'Admin user created successfully',
      user: admin.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticates admin or student and returns JWT token.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user);
    return res.status(200).json({
      message: 'Login successful',
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile.
 */
const getMe = async (req, res) => {
  return res.status(200).json({
    user: req.user.toSafeJSON(),
  });
};

/**
 * PUT /api/auth/password
 * Updates the current user's password after verifying currentPassword.
 */
const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({ message: 'Password updated successfully' });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  bootstrapAdmin,
  createAdmin,
  login,
  getMe,
  updatePassword,
};
