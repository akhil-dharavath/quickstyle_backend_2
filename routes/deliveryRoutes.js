const asyncHandler = require("express-async-handler");



// module.exports = router;


const express = require('express');
const router = express.Router();
const { updateLocation, toggleAvailability, getAssignedOrders, getAvailablePickups, updateDeliveryStatus, getDeliveryHistory, claimOrder } = require('../controllers/deliveryController');
const { protect } = require('../middlewares/authMiddleware');

// Middleware to check if user is delivery partner
const deliveryPartner = (req, res, next) => {
    if (req.user && req.user.role === 'delivery') {
        next();
    } else {
        res.status(401);
        throw new Error('Not authorized as a delivery partner');
    }
};

/**
 * @swagger
 * tags:
 *   name: Delivery
 *   description: Delivery partner APIs
 */

/**
 * @swagger
 * /api/delivery/location:
 *   put:
 *     summary: Update delivery partner location
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               latitude:
 *                 type: number
 *                 example: 17.385044
 *               longitude:
 *                 type: number
 *                 example: 78.486671
 *     responses:
 *       200:
 *         description: Location updated successfully
 *       401:
 *         description: Not authorized
 */
router.put('/location', protect, deliveryPartner, asyncHandler(updateLocation));

/**
 * @swagger
 * /api/delivery/status:
 *   put:
 *     summary: Toggle delivery partner availability
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Availability updated successfully
 *       401:
 *         description: Not authorized
 */
router.put('/status', protect, deliveryPartner, asyncHandler(toggleAvailability));

/**
 * @swagger
 * /api/delivery/orders:
 *   get:
 *     summary: Get assigned orders for delivery partner
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Assigned orders retrieved successfully
 *       401:
 *         description: Not authorized
 */
router.get('/orders', protect, deliveryPartner, asyncHandler(getAssignedOrders));

/**
 * @swagger
 * /api/delivery/available-orders:
 *   get:
 *     summary: Get unassigned orders ready for pickup
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Available orders retrieved successfully
 *       401:
 *         description: Not authorized
 */
router.get('/available-orders', protect, deliveryPartner, asyncHandler(getAvailablePickups));

/**
 * @swagger
 * /api/delivery/order/{id}/status:
 *   put:
 *     summary: Update delivery status of an order
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Order ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *                 example: delivered
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *       401:
 *         description: Not authorized
 *       404:
 *         description: Order not found
 */
router.put('/order/:id/status', protect, deliveryPartner, asyncHandler(updateDeliveryStatus));

// @desc    Get delivery history (completed orders)
// @route   GET /api/delivery/history
router.get('/history', protect, deliveryPartner, asyncHandler(getDeliveryHistory));

// @desc    Claim an available/unassigned order
// @route   PUT /api/delivery/order/:id/claim
router.put('/order/:id/claim', protect, deliveryPartner, asyncHandler(claimOrder));

module.exports = router;
