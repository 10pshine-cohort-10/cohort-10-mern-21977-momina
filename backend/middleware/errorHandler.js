const logger = require('../config/logger');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const isServerError = statusCode >= 500;

  logger.error(
    {
      err: {
        message: err.message,
        stack: err.stack,
        code: err.code,
      },
      method: req.method,
      url: req.originalUrl,
      statusCode,
    },
    'Unhandled or operational error occurred'
  );

  res.status(statusCode).json({
    success: false,
    message: isServerError ? 'Internal server error' : err.message,
  });
};

module.exports = errorHandler;