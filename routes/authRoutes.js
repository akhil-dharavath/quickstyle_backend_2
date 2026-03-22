const asyncHandler = require("express-async-handler");

// router.post('/register', asyncHandler(registerUser));
// router.post('/login', asyncHandler(loginUser));

// module.exports = router;


const express = require('express');
const router = express.Router();
const { 
  registerUser, loginUser, inviteUser, setPasswordFromInvite, googleAuth, 
  sendRegistrationOtp, registerWithOtp, updateProfile,
  requestEmailUpdateOtp, verifyEmailUpdate, requestPhoneUpdateOtp, verifyPhoneUpdate
} = require('../controllers/authController');
const { protect, admin } = require('../middlewares/authMiddleware');
const { otpLimiter } = require('../server');
const { z } = require('zod');
const validateZod = require('../middlewares/validateZod');

// Zod Schemas
const registerSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Valid email is required'),
    password: z.string().min(6, 'Password must be at least 6 characters')
  })
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Valid email is required'),
    password: z.string().min(1, 'Password is required')
  })
});
const rateLimit = require('express-rate-limit');

// Tight rate limiter for Authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many authentication attempts. Please wait before trying again.',
  keyGenerator: (req) => req.ip,
});

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication APIs
 */

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *                 example: John Doe
 *               email:
 *                 type: string
 *                 example: john@example.com
 *               password:
 *                 type: string
 *                 example: 123456
 *               role:
 *                 type: string
 *                 example: customer
 *     responses:
 *       201:
 *         description: User registered successfully
 *       400:
 *         description: User already exists or invalid data
 */
router.post('/register', authLimiter, validateZod(registerSchema), asyncHandler(registerUser));

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user and receive JWT token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: john@example.com
 *               password:
 *                 type: string
 *                 example: 123456
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid email or password
 */
router.post('/login', authLimiter, validateZod(loginSchema), asyncHandler(loginUser));

/**
 * @swagger
 * /api/auth/google:
 *   post:
 *     summary: Google OAuth Login/Signup
 *     tags: [Auth]
 */
router.post('/google', asyncHandler(googleAuth));

/**
 * @swagger
 * /api/auth/invite:
 *   post:
 *     summary: Invite a seller or delivery person
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 */
router.post('/invite', protect, admin, asyncHandler(inviteUser));

/**
 * @swagger
 * /api/auth/set-password:
 *   post:
 *     summary: Set password using an invite token
 *     tags: [Auth]
 */
router.post('/set-password', asyncHandler(setPasswordFromInvite));

/**
 * @swagger
 * /api/auth/send-otp:
 *   post:
 *     summary: Send OTP for registration
 *     tags: [Auth]
 */
router.post('/send-otp', otpLimiter, asyncHandler(sendRegistrationOtp));

/**
 * @swagger
 * /api/auth/register-otp:
 *   post:
 *     summary: Register a new user with OTP
 *     tags: [Auth]
 */
router.post('/register-otp', asyncHandler(registerWithOtp));

/**
 * @swagger
 * /api/auth/profile:
 *   put:
 *     summary: Update user profile
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 */
router.put('/profile', protect, asyncHandler(updateProfile));

// Profile OTP Updates
router.post('/profile/email/request-otp', protect, asyncHandler(requestEmailUpdateOtp));
router.post('/profile/email/verify', protect, asyncHandler(verifyEmailUpdate));
router.post('/profile/phone/request-otp', protect, asyncHandler(requestPhoneUpdateOtp));
router.post('/profile/phone/verify', protect, asyncHandler(verifyPhoneUpdate));

module.exports = router;

router.get('/me', protect, asyncHandler(async (req, res) => {
  res.json(req.user);
}));
