const asyncHandler = require('express-async-handler');
const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderToPaid,
  requestReplacement,
  getShopOrders,
  updateOrderStatusBySeller,
  cancelOrder
} = require('../controllers/orderController');
const { protect, seller } = require('../middlewares/authMiddleware');

/**
 * @swagger
 * tags:
 *   name: Orders
 *   description: Order management APIs
 */

/**
 * @swagger
 * /api/orders:
 *   post:
 *     summary: Create a new order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       201:
 *         description: Order created successfully
 *       401:
 *         description: Not authorized
 */
router.route('/')
  .post(protect, asyncHandler(createOrder));

/**
 * @swagger
 * /api/orders/myorders:
 *   get:
 *     summary: Get current user's orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of orders
 *       401:
 *         description: Not authorized
 */
router.route('/myorders')
  .get(protect, asyncHandler(getMyOrders));

/**
 * @swagger
 * /api/orders/shop-orders:
 *   get:
 *     summary: Get shop's orders (Seller)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of shop orders
 *       401:
 *         description: Not authorized
 */
router.route('/shop-orders')
  .get(protect, seller, asyncHandler(getShopOrders));

/**
 * @swagger
 * /api/orders/{id}:
 *   get:
 *     summary: Get order by ID
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Order details
 *       401:
 *         description: Not authorized
 */
router.route('/:id')
  .get(protect, asyncHandler(getOrderById));

/**
 * @swagger
 * /api/orders/{id}/pay:
 *   put:
 *     summary: Mark order as paid
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Order marked as paid
 *       401:
 *         description: Not authorized
 */
router.route('/:id/pay')
  .put(protect, asyncHandler(updateOrderToPaid));

/**
 * @swagger
 * /api/orders/{id}/replace/{itemId}:
 *   post:
 *     summary: Request replacement for an item
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason: { type: string }
 *               description: { type: string }
 *     responses:
 *       200:
 *         description: Replacement requested
 *       401:
 *         description: Not authorized
 */
router.route('/:id/replace/:itemId')
  .post(protect, asyncHandler(requestReplacement));

/**
 * @swagger
 * /api/orders/{id}/status:
 *   put:
 *     summary: Update order status (Seller)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: string }
 *     responses:
 *       200:
 *         description: Order status updated
 *       401:
 *         description: Not authorized
 */
router.route('/:id/status')
  .put(protect, seller, asyncHandler(updateOrderStatusBySeller));

/**
 * @swagger
 * /api/orders/{id}/cancel:
 *   put:
 *     summary: Cancel order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Order cancelled
 *       401:
 *         description: Not authorized
 */
router.route('/:id/cancel')
  .put(protect, asyncHandler(cancelOrder));

module.exports = router;
