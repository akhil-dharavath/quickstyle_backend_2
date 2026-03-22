const User = require('../models/User');
const Order = require('../models/Order');

// @desc    Update Delivery Partner Location
// @route   PUT /api/delivery/location
// @access  Private (Delivery Partner)
const updateLocation = async (req, res, next) => {
  try {
    const { lat, lng } = req.body;
    if (!lat || !lng) {
      res.status(400);
      throw new Error('lat and lng are required');
    }
    const user = await User.findById(req.user._id);
    if (user && user.role === 'delivery') {
      user.deliveryProfile.currentLocation = {
        type: 'Point',
        coordinates: [lng, lat] // GeoJSON: [lng, lat]
      };
      await user.save();
      res.json({ success: true, location: user.deliveryProfile.currentLocation });
    } else {
      res.status(403);
      throw new Error('Not authorized as delivery partner');
    }
  } catch (error) { next(error); }
};

// @desc    Toggle Availability
// @route   PUT /api/delivery/status
// @access  Private (Delivery Partner)
const toggleAvailability = async (req, res, next) => {
  try {
    const { isAvailable } = req.body;
    const user = await User.findById(req.user._id);
    if (user && user.role === 'delivery') {
      user.deliveryProfile.isAvailable = isAvailable;
      await user.save();
      res.json({ success: true, isAvailable: user.deliveryProfile.isAvailable });
    } else {
      res.status(403);
      throw new Error('Not authorized');
    }
  } catch (error) { next(error); }
};

// @desc    Get Assigned Orders
// @route   GET /api/delivery/orders
// @access  Private (Delivery Partner)
const getAssignedOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      $or: [
        { assignedDeliveryPersonId: req.user._id },
        {
          deliveryStatus: { $in: ['Pending', 'Ready for Pickup'] },
          assignedDeliveryPersonId: null
        }
      ]
    })
      .populate('userId', 'name contactNumber')
      .populate('shopId', 'name location address');
    res.json(orders);
  } catch (error) { next(error); }
};


// @desc    Get Available Pickups (Unassigned)
// @route   GET /api/delivery/available-orders
// @access  Private (Delivery Partner)
const getAvailablePickups = async (req, res, next) => {
  try {
    const orders = await Order.find({
      deliveryStatus: { $in: ['Pending', 'Ready for Pickup'] },
      $or: [
        { assignedDeliveryPersonId: null },
        { assignedDeliveryPersonId: { $exists: false } }
      ]
    })
      .populate('userId', 'name contactNumber email')
      .populate('shopId', 'name location address');
    res.json(orders);
  } catch (error) { next(error); }
};

const { generateInvoice } = require('../services/invoiceService');
const { sendInvoiceEmail } = require('../utils/emailService'); // FIX: consolidated email service

// @desc    Update Order Delivery Status (e.g., Picked Up, Delivered)
// @route   PUT /api/delivery/order/:id/status
// @access  Private (Delivery Partner)
const updateDeliveryStatus = async (req, res, next) => {
  try {
    const { status, otp } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) { res.status(404); throw new Error('Order not found'); }

    // FIX: Added null check to prevent TypeError when assignedDeliveryPersonId is null
    if (!order.assignedDeliveryPersonId ||
      order.assignedDeliveryPersonId.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to update this order');
    }

    if (status === 'Delivered') {
      // FIX: OTP verification — only if order has an OTP set
      if (order.otp) {
        if (!otp || order.otp.toString() !== otp.toString()) {
          res.status(400);
          throw new Error('Invalid OTP. Cannot mark as delivered.');
        }
      }

      // FIX: Keep both status fields in sync
      order.deliveryStatus = 'Delivered';
      order.status = 'Delivered';

      // Release delivery partner
      const deliveryUser = await User.findById(req.user._id);
      if (deliveryUser) {
        deliveryUser.deliveryProfile.assignedOrderId = null;
        deliveryUser.deliveryProfile.totalDeliveries =
          (deliveryUser.deliveryProfile.totalDeliveries || 0) + 1;
        await deliveryUser.save();
      }

      // Invoice — non-blocking
      try {
        await order.populate('userId', 'name email');
        await order.populate('items.productId'); // FIX: Populate productId for generateInvoice
        if (order.userId?.email) {
          const pdfBuffer = await generateInvoice(order);
          await sendInvoiceEmail(order, pdfBuffer, order.userId.email);
        }
      } catch (invoiceErr) {
        console.error('Invoice/email error (non-blocking):', invoiceErr.message);
      }

    } else if (status === 'Picked Up') {
      // FIX: Keep both status fields in sync
      order.deliveryStatus = 'Picked Up';
      order.status = 'Picked Up';
    } else {
      order.deliveryStatus = status;
      order.status = status;
    }

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    next(error);
  }
};


// @desc    Get Delivery History (completed deliveries)
// @route   GET /api/delivery/history
// @access  Private (Delivery Partner)
const getDeliveryHistory = async (req, res, next) => {
  try {
    const orders = await Order.find({
      assignedDeliveryPersonId: req.user._id,
      deliveryStatus: 'Delivered'
    })
      .populate('userId', 'name contactNumber')
      .populate('shopId', 'name address')
      .sort({ updatedAt: -1 });
    res.json(orders);
  } catch (error) { next(error); }
};

// @desc    Claim an unassigned order
// @route   PUT /api/delivery/order/:id/claim
// @access  Private (Delivery Partner)
const claimOrder = async (req, res, next) => {
  try {
    // FIX: Use atomic findOneAndUpdate to prevent two partners claiming the same order
    const order = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        $or: [
          { assignedDeliveryPersonId: null },
          { assignedDeliveryPersonId: { $exists: false } }
        ],
        deliveryStatus: { $in: ['Pending', 'Ready for Pickup'] }
      },
      {
        assignedDeliveryPersonId: req.user._id,
        deliveryStatus: 'Confirmed',
        status: 'Confirmed'
      },
      { new: true }
    );

    if (!order) {
      res.status(409);
      throw new Error('Order is no longer available to claim');
    }

    // Mark delivery partner as assigned
    await User.findByIdAndUpdate(req.user._id, {
      'deliveryProfile.assignedOrderId': order._id
    });

    res.json(order);
  } catch (error) { next(error); }
};

module.exports = {
  updateLocation, toggleAvailability, getAssignedOrders,
  getAvailablePickups, updateDeliveryStatus, getDeliveryHistory, claimOrder
};
