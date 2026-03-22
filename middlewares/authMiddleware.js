const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        res.status(401);
        return next(new Error('Not authorized, user not found'));
      }

      // FIX: Check if user is blocked — blocked users can no longer use their JWT
      if (user.isActive === false) {
        res.status(403);
        return next(new Error('Account has been blocked. Please contact support.'));
      }

      req.user = user;
      return next();
    } catch (error) {
      console.error(error);
      res.status(401);
      return next(new Error('Not authorized, token failed'));
    }
  }

  // FIX: Use early return to avoid control flow fall-through
  if (!token) {
    res.status(401);
    return next(new Error('Not authorized, no token'));
  }
};

// Generic authorize wrapper for multiple roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403);
      return next(new Error(`User role ${req.user ? req.user.role : 'Unknown'} is not authorized to access this route`));
    }
    next();
  };
};

// Legacy support
const admin = authorize('admin');
const seller = authorize('seller', 'admin');

module.exports = { protect, admin, seller, authorize };
