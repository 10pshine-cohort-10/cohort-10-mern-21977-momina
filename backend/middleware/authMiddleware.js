const { verifyToken } = require('../services/authService');

const requireAuth = (req, res, next) => {
  const authHeader = req.headers?.authorization || '';
  const [scheme, token] = String(authHeader).split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({
      success: false,
      message: 'Authorization token is required',
    });
  }

  const payload = verifyToken(token);
  const userId = Number(payload?.userId);
  if (!payload || !Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
    });
  }

  req.user = { ...payload, userId };
  return next();
};

module.exports = {
  requireAuth,
};