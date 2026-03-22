const responseHandler = (req, res, next) => {
  const originalJson = res.json;

  res.json = function (data) {
    // Prevent double-wrapping if the data is already in the standard format
    // or if it's an error response (handled explicitly by errorHandler)
    if (
        data && 
        typeof data === 'object' && 
        ('success' in data) && 
        (('error' in data) || ('data' in data))
    ) {
      return originalJson.call(this, data);
    }

    const standardResponse = {
      success: res.statusCode >= 200 && res.statusCode < 300,
      data: data,
      error: null
    };

    return originalJson.call(this, standardResponse);
  };

  next();
};

module.exports = responseHandler;
