const { upload } = require('../utils/s3Upload');

// @desc    Upload a single image to AWS S3
// @route   POST /api/upload
// @access  Private (requires auth)
const uploadSingleImage = (req, res) => {
  const singleUpload = upload.single('image');

  singleUpload(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File too large. Max size is 5MB.' });
      }
      return res.status(400).json({ message: err.message || 'Upload failed' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    return res.status(200).json({
      url: req.file.location, // The public S3 URL
      key: req.file.key,
      message: 'Image uploaded successfully',
    });
  });
};

// @desc    Upload multiple images to AWS S3 (max 10)
// @route   POST /api/upload/multiple
// @access  Private (requires auth)
const uploadMultipleImages = (req, res) => {
  const multiUpload = upload.array('images', 10);

  multiUpload(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'One or more files exceed 5MB limit.' });
      }
      return res.status(400).json({ message: err.message || 'Upload failed' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No image files provided' });
    }

    const urls = req.files.map((file) => ({
      url: file.location,
      key: file.key,
    }));

    return res.status(200).json({
      urls,
      message: `${urls.length} image(s) uploaded successfully`,
    });
  });
};

module.exports = { uploadSingleImage, uploadMultipleImages };
