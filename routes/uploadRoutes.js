const asyncHandler = require("express-async-handler");
const express = require('express');
const router = express.Router();
const { uploadSingleImage, uploadMultipleImages } = require('../controllers/uploadController');
const { protect } = require('../middlewares/authMiddleware');

// POST /api/upload — Upload a single image
router.post('/', protect, asyncHandler(uploadSingleImage));

// POST /api/upload/multiple — Upload multiple images (up to 10)
router.post('/multiple', protect, asyncHandler(uploadMultipleImages));

module.exports = router;
