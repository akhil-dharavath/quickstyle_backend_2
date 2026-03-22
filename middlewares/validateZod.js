const { ZodError } = require('zod');

const validateZod = (schema) => (req, res, next) => {
  try {
    schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    next();
  } catch (err) {
    if (err instanceof ZodError) {
      // Map Zod errors to a readable string format with the field path included
      const messages = err.errors.map((e) => `${e.path.join('.').replace('body.', '')}: ${e.message}`).join(', ');
      const error = new Error(messages);
      error.code = 'VALIDATION_ERROR';
      res.status(400);
      return next(error);
    }
    next(err);
  }
};

module.exports = validateZod;
