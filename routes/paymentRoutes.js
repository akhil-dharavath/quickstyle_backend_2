const asyncHandler = require("express-async-handler");


// module.exports = router;


const express = require('express');
const router = express.Router();
const { createPaymentOrder, verifyPayment, getRazorpayKey } = require('../controllers/paymentController');
const { protect } = require('../middlewares/authMiddleware');

/**
 * @swagger
 * tags:
 *   name: Payment
 *   description: Payment & Razorpay APIs
 */

/**
 * @swagger
 * /api/payment/key:
 *   get:
 *     summary: Get Razorpay public key
 *     tags: [Payment]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Razorpay key retrieved successfully
 *       401:
 *         description: Not authorized
 */
router.get('/key', protect, asyncHandler(getRazorpayKey));

/**
 * @swagger
 * /api/payment/create-order:
 *   post:
 *     summary: Create Razorpay order
 *     tags: [Payment]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount:
 *                 type: number
 *                 example: 50000
 *               currency:
 *                 type: string
 *                 example: INR
 *               receipt:
 *                 type: string
 *                 example: order_rcptid_11
 *     responses:
 *       200:
 *         description: Razorpay order created successfully
 *       401:
 *         description: Not authorized
 */
router.post('/create-order', protect, asyncHandler(createPaymentOrder));

/**
 * @swagger
 * /api/payment/verify:
 *   post:
 *     summary: Verify Razorpay payment
 *     tags: [Payment]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               razorpay_order_id:
 *                 type: string
 *                 example: order_9A33XWu170gUtm
 *               razorpay_payment_id:
 *                 type: string
 *                 example: pay_29QQoUBi66xm2f
 *               razorpay_signature:
 *                 type: string
 *                 example: generated_signature_here
 *     responses:
 *       200:
 *         description: Payment verified successfully
 *       400:
 *         description: Invalid payment signature
 *       401:
 *         description: Not authorized
 */
router.post('/verify', protect, asyncHandler(verifyPayment));

module.exports = router;
