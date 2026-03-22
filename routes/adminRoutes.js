const asyncHandler = require('express-async-handler');
const express = require('express');
const router = express.Router();
const {
  getAdminSettings, updateAdminSettings, getPendingProducts, approveProduct,
  getUsers, toggleUserStatus, deleteUser, getDashboardStats, getAllOrders,
  getActiveDeliveries, getDeliveryPersons, deleteDeliveryPerson
} = require('../controllers/adminController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.route('/dashboard')
  .get(protect, admin, asyncHandler(getDashboardStats));

router.route('/settings')
  .get(protect, admin, asyncHandler(getAdminSettings))
  .put(protect, admin, asyncHandler(updateAdminSettings));

router.route('/pending-products')
  .get(protect, admin, asyncHandler(getPendingProducts));

router.route('/products/:id/approve')
  .put(protect, admin, asyncHandler(approveProduct));

router.route('/users')
  .get(protect, admin, asyncHandler(getUsers));

router.route('/users/:id/status')
  .put(protect, admin, asyncHandler(toggleUserStatus));

router.route('/users/:id')
  .delete(protect, admin, asyncHandler(deleteUser));

router.route('/active-deliveries')
  .get(protect, admin, asyncHandler(getActiveDeliveries));

// FIX: Added getAllOrders so admin orders page populates real customer/shop names
router.route('/orders')
  .get(protect, admin, asyncHandler(getAllOrders));

router.route('/delivery-persons')
  .get(protect, admin, asyncHandler(getDeliveryPersons));

router.route('/delivery-persons/:id')
  .delete(protect, admin, asyncHandler(deleteDeliveryPerson));

module.exports = router;
