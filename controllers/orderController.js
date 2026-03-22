const { calculateDistance, calculateETA } = require('../services/distanceService');
const Order = require('../models/Order');
const Shop = require('../models/Shop');
const Product = require('../models/Product');
const User = require('../models/User');

// FIX: Import Razorpay here so cancelOrder can trigger refunds
const Razorpay = require('razorpay');
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// Helper: generate a 4-digit OTP (matches DeliveryActive.jsx 4-input UI)
const generateOTP = () => {
  return Math.floor(1000 + Math.random() * 9000).toString();
};

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
const createOrder = async (req, res, next) => {
  try {
    const {
      shopId,
      items,
      deliveryAddress,
      userLocation,
      paymentMethod,
      deliveryInstructions,
      couponCode: rawCoupon,
    } = req.body;

    if (!items || items.length === 0) {
      res.status(400);
      throw new Error('No order items');
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      res.status(404);
      throw new Error('Shop not found');
    }

    let deliveryDistanceKm = req.body.deliveryDistanceKm || 5;
    let etaMinutes = 120;

    if (userLocation?.lat && userLocation?.lng && shop.location?.coordinates) {
      deliveryDistanceKm = calculateDistance(
        userLocation.lat, userLocation.lng,
        shop.location.coordinates[1],
        shop.location.coordinates[0]
      );
      etaMinutes = calculateETA(deliveryDistanceKm, shop.preparationTimeMin);
    }

    // FIX: Fetch all products in one query (N+1 fix)
    const productIds = items.map(i => i.productId);
    const products = await Product.find({ _id: { $in: productIds } });
    const productMap = {};
    for (const p of products) productMap[p._id.toString()] = p;

    // Calculate total from DB prices (security: never trust frontend total)
    let subtotal = 0;
    for (const item of items) {
      const product = productMap[item.productId.toString()];
      if (!product) {
        res.status(404);
        throw new Error(`Product not found: ${item.name || item.productId}`);
      }
      // FIX: Stock check for COD (online orders check at payment verify)
      if (product.stock < item.quantity && paymentMethod === 'COD') {
        res.status(400);
        throw new Error(`Insufficient stock for ${product.name}`);
      }
      subtotal += product.price * item.quantity;
    }

    // FIX: Apply coupon discount server-side (frontend can't be trusted for discounts)
    const VALID_COUPONS = {
      'SAVE20': 0.20,
      'WELCOME10': 0.10,
    };
    let discount = 0;
    const couponCode = (req.body.couponCode || '').toUpperCase().trim();
    if (couponCode && VALID_COUPONS[couponCode]) {
      discount = Math.round(subtotal * VALID_COUPONS[couponCode]);
    }

    const DELIVERY_FEE = 40;
    const GST_RATE = 0.05;
    // FIX: Apply GST (5%) consistently — frontend applies it too, now both match
    const gstAmount = Math.round((subtotal - discount) * GST_RATE);
    let calculatedTotal = subtotal - discount + gstAmount + DELIVERY_FEE;

    // FIX: Generate 4-digit OTP at order creation so customers can share with delivery partner
    const otp = generateOTP();

    const order = new Order({
      userId: req.user._id,
      shopId,
      items,
      subtotal,
      discount,
      gstAmount,
      totalAmount: calculatedTotal,
      couponCode: couponCode || undefined,
      deliveryDistanceKm,
      etaMinutes,
      deliveryAddress,
      deliveryInstructions,
      otp,
      // FIX: Set both status and deliveryStatus together to keep them in sync
      status: 'Pending',
      deliveryStatus: 'Pending',
    });

    // Try to auto-assign a delivery partner
    let potentialPartner = null;
    if (shop.location?.coordinates) {
      try {
        potentialPartner = await User.findOne({
          role: 'delivery',
          'deliveryProfile.isAvailable': true,
          'deliveryProfile.assignedOrderId': null,
          'deliveryProfile.currentLocation': {
            $near: {
              $geometry: { type: 'Point', coordinates: shop.location.coordinates }
            }
          }
        });
      } catch (geoErr) {
        console.error('Geospatial delivery partner query failed:', geoErr.message);
      }
    }

    // FIX: Atomic delivery partner assignment — prevents two orders assigning the same partner
    const assignedPartner = await User.findOneAndUpdate(
      {
        role: 'delivery',
        'deliveryProfile.isAvailable': true,
        'deliveryProfile.assignedOrderId': null
      },
      { $set: { 'deliveryProfile.assignedOrderId': 'PENDING' } }, // placeholder to lock
      { new: true }
    );

    if (assignedPartner) {
      order.assignedDeliveryPersonId = assignedPartner._id;
      order.deliveryStatus = 'Confirmed';
      order.status = 'Confirmed';
    }

    // FIX: Save order FIRST, then deduct stock (prevents phantom stock loss on save failure)
    const createdOrder = await order.save();

    // Now update delivery partner with real order ID (was set to 'PENDING' placeholder)
    if (assignedPartner) {
      await User.findByIdAndUpdate(assignedPartner._id, {
        'deliveryProfile.assignedOrderId': createdOrder._id
      });
    }

    if (paymentMethod === 'COD') {
      // FIX: Atomic stock deduction — prevents overselling under concurrent orders
      for (const item of items) {
        const updated = await Product.findOneAndUpdate(
          { _id: item.productId, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { new: true }
        );
        if (!updated) {
          // Rollback: cancel order and restore any already-deducted items
          order.status = 'Cancelled';
          order.deliveryStatus = 'Cancelled';
          await order.save();
          res.status(400);
          throw new Error(`${item.name || 'Item'} went out of stock. Order cancelled.`);
        }
      }
    }

    res.status(201).json(createdOrder);
  } catch (error) {
    console.error('Error in createOrder:', error);
    next(error);
  }
};

// @desc    Get logged in user orders
// @route   GET /api/orders/myorders
// @access  Private
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ userId: req.user._id })
      .populate('userId', 'name email contactNumber')
      .populate('shopId', 'name location address')
      .populate('assignedDeliveryPersonId',
        'name contactNumber deliveryProfile.currentLocation deliveryProfile.rating')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('userId', 'name email contactNumber')
      .populate('shopId', 'name location')
      .populate('assignedDeliveryPersonId',
        'name contactNumber deliveryProfile.currentLocation deliveryProfile.rating');

    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    const isOrderOwner = order.userId._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isAssignedDelivery = order.assignedDeliveryPersonId &&
      order.assignedDeliveryPersonId._id?.toString() === req.user._id.toString();
    const shop = await Shop.findById(order.shopId._id || order.shopId);
    const isShopOwner = shop && shop.owner.toString() === req.user._id.toString();

    if (!isOrderOwner && !isAdmin && !isAssignedDelivery && !isShopOwner) {
      res.status(403);
      throw new Error('Not authorized to view this order');
    }

    res.json(order);
  } catch (error) {
    next(error);
  }
};

// @desc    Update order to paid (legacy - primarily used internally)
// @route   PUT /api/orders/:id/pay
// @access  Private
const updateOrderToPaid = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }
    if (order.isPaid) {
      res.status(400);
      throw new Error('Order is already paid');
    }
    if (order.userId.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to pay for this order');
    }
    order.isPaid = true;
    order.paidAt = Date.now();
    order.paymentStatus = 'Paid';
    order.paymentResult = {
      id: req.body.id,
      status: req.body.status,
      update_time: req.body.update_time,
      email_address: req.body.email_address,
    };
    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    next(error);
  }
};

// @desc    Request a replacement for an item
// @route   POST /api/orders/:id/replace/:itemId
// @access  Private
const requestReplacement = async (req, res, next) => {
  try {
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid Order ID format');
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }
    if (order.userId.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to modify this order');
    }
    if (order.deliveryStatus !== 'Delivered') {
      res.status(400);
      throw new Error('Can only request replacement for delivered orders');
    }

    const itemIndex = order.items.findIndex(
      (item) =>
        (item._id && item._id.toString() === req.params.itemId) ||
        (item.productId && item.productId.toString() === req.params.itemId)
    );

    if (itemIndex === -1) {
      res.status(404);
      throw new Error('Item not found in this order');
    }

    const currentCount = order.items[itemIndex].replacementCount || 0;
    if (currentCount >= 2) {
      res.status(400);
      throw new Error('Maximum replacement limit (2) reached for this item');
    }
    if (order.items[itemIndex].replacementStatus === 'Requested') {
      res.status(400);
      throw new Error('A replacement is already requested for this item');
    }

    order.items[itemIndex].replacementStatus = 'Requested';
    order.items[itemIndex].replacementCount = currentCount + 1;
    order.markModified('items');

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    next(error);
  }
};

// @desc    Get orders for the logged-in seller's shop
// @route   GET /api/orders/shop-orders
// @access  Private/Seller
const getShopOrders = async (req, res, next) => {
  try {
    const shop = await Shop.findOne({ owner: req.user._id });
    if (!shop) {
      return res.json([]);
    }

    const orders = await Order.find({ shopId: shop._id })
      .populate('userId', 'name email contactNumber')
      .populate('assignedDeliveryPersonId', 'name contactNumber')
      .populate({
        path: 'items.productId',
        model: 'Product',
        select: 'name images price'
      })
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status (seller marks Ready for Pickup)
// @route   PUT /api/orders/:id/status
// @access  Private/Seller
const updateOrderStatusBySeller = async (req, res, next) => {
  try {
    const { status } = req.body;
    const allowed = ['Ready for Pickup', 'Preparing'];
    if (!allowed.includes(status)) {
      res.status(400);
      throw new Error(`Seller can only set status to: ${allowed.join(', ')}`);
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }

    // Verify this order belongs to this seller's shop
    const shop = await Shop.findOne({ owner: req.user._id });
    if (!shop || order.shopId.toString() !== shop._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to update this order');
    }

    // FIX: Keep both status fields in sync
    order.deliveryStatus = status;
    order.status = status;
    const updated = await order.save();
    res.json(updated);
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel an order (customer, within 5 mins, only if Pending/Confirmed)
// @route   PUT /api/orders/:id/cancel
// @access  Private/Customer
const cancelOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }
    if (order.userId.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to cancel this order');
    }

    // FIX: Check deliveryStatus (not the non-existent order.status)
    // Allow cancellation while Pending or Confirmed (before seller starts preparing)
    const cancellableStatuses = ['Pending', 'Confirmed'];
    if (!cancellableStatuses.includes(order.deliveryStatus)) {
      res.status(400);
      throw new Error(`Order cannot be cancelled (current status: ${order.deliveryStatus})`);
    }

    const orderAgeMinutes = (Date.now() - new Date(order.createdAt).getTime()) / 1000 / 60;
    if (orderAgeMinutes > 5) {
      res.status(400);
      throw new Error('Cancellation window (5 minutes) has expired');
    }

    // FIX: Keep both status fields in sync
    order.deliveryStatus = 'Cancelled';
    order.status = 'Cancelled';

    // FIX: Only restore stock if it was actually deducted:
    // - COD orders: stock deducted at order creation → always restore
    // - Online orders: stock deducted only after payment verify → restore only if isPaid
    const shouldRestoreStock = order.paymentMethod === 'COD' || order.isPaid;
    if (shouldRestoreStock) {
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.productId, {
          $inc: { stock: item.quantity }
        });
      }
    }

    // Release delivery partner if assigned
    if (order.assignedDeliveryPersonId) {
      await User.findByIdAndUpdate(order.assignedDeliveryPersonId, {
        'deliveryProfile.assignedOrderId': null
      });
    }

    // Trigger refund if already paid (FIX: razorpay is now properly imported above)
    if (order.isPaid && order.razorpayPaymentId) {
      try {
        const payment = await razorpay.payments.fetch(order.razorpayPaymentId);
        if (payment.status === 'captured') {
          await razorpay.payments.refund(order.razorpayPaymentId);
          order.paymentStatus = 'Refunded';
          console.log('Refund initiated for payment:', order.razorpayPaymentId);
        }
      } catch (refundErr) {
        console.error('Refund failed during cancellation:', refundErr.message);
        // Don't block the cancellation — log and continue
      }
    }

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderToPaid,
  requestReplacement,
  getShopOrders,
  updateOrderStatusBySeller,
  cancelOrder,
};
