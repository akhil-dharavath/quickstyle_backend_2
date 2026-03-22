const asyncHandler = require("express-async-handler");
// const express = require('express');
// const router = express.Router();
// const { getShops, getShopById, createShop, updateShop } = require('../controllers/shopController');
// const { protect, admin } = require('../middlewares/authMiddleware');

// router.route('/')
//     .get(getShops)
//     .post(protect, admin, asyncHandler(createShop));

// router.route('/:id')
//     .get(getShopById)
//     .put(protect, admin, asyncHandler(updateShop));

// module.exports = router;

const express = require('express');
const router = express.Router();
const { getShops, getShopById, createShop, updateShop, getMyShop, updateMyShop } = require('../controllers/shopController');
const { protect, admin, seller } = require('../middlewares/authMiddleware');

/**
 * @swagger
 * tags:
 *   name: Shops
 *   description: Shop management APIs
 */

/**
 * @swagger
 * /api/shops:
 *   get:
 *     summary: Get all shops
 *     tags: [Shops]
 *     responses:
 *       200:
 *         description: List of shops
 *
 *   post:
 *     summary: Create a new shop (Admin only)
 *     tags: [Shops]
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
 *         description: Shop created successfully
 *       401:
 *         description: Not authorized
 *       403:
 *         description: Admin access required
 */
router.route('/')
    .get(getShops)
    .post(protect, seller, asyncHandler(createShop));

/**
 * @swagger
 * /api/shops/my-shop:
 *   get:
 *     summary: Get own shop
 *     tags: [Shops]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Shop Details
 *   put:
 *     summary: Update own shop
 *     tags: [Shops]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Updated Details
 */
router.route('/my-shop')
    .get(protect, seller, asyncHandler(getMyShop))
    .put(protect, seller, asyncHandler(updateMyShop));

/**
 * @swagger
 * /api/shops/{id}:
 *   get:
 *     summary: Get shop by ID
 *     tags: [Shops]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Shop ID
 *     responses:
 *       200:
 *         description: Shop details
 *       404:
 *         description: Shop not found
 *
 *   put:
 *     summary: Update shop (Admin only)
 *     tags: [Shops]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Shop ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       200:
 *         description: Shop updated successfully
 *       401:
 *         description: Not authorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Shop not found
 */
router.route('/:id')
    .get(getShopById)
    .put(protect, admin, asyncHandler(updateShop));

module.exports = router;
