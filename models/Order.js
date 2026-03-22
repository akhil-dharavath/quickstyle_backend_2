const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Shop',
    required: true,
  },
  items: {
    type: [{
      productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true
      },
      name: String,
      quantity: { type: Number, required: true },
      price: { type: Number, required: true },
      image: String,
      selectedSize: String,
      selectedColor: String,
      replacementCount: { type: Number, default: 0 },
      replacementStatus: {
        type: String,
        enum: ['None', 'Requested', 'Approved', 'Rejected'],
        default: 'None'
      }
    }],
    validate: [v => v.length > 0, 'Order must contain at least one item']
  },
  subtotal: { type: Number, default: 0, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  gstAmount: { type: Number, default: 0, min: 0 },
  couponCode: { type: String },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  deliveryDistanceKm: {
    type: Number,
    default: 5,
  },
  etaMinutes: {
    type: Number,
    default: 120,
  },

  // FIX: Added top-level status field that mirrors deliveryStatus for simpler querying
  // cancelOrder, SellerOrders, and status badges all rely on this field
  status: {
    type: String,
    enum: ['Pending', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Picked Up',
           'Out for Delivery', 'On the way', 'Delivered', 'Cancelled'],
    default: 'Pending',
  },

  // Delivery Status (primary source of truth for delivery flow)
  deliveryStatus: {
    type: String,
    // FIX: Added 'On the way' to match the status enum (was missing, caused validation errors)
    enum: ['Pending', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Picked Up',
           'Out for Delivery', 'On the way', 'Delivered', 'Cancelled'],
    default: 'Pending',
  },
  assignedDeliveryPersonId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  deliveryPersonLocation: {
    lat: Number,
    lng: Number
  },
  // FIX: OTP is now 4 digits to match DeliveryActive.jsx UI (4 input boxes)
  otp: {
    type: String
  },
  pickupPhoto: String,
  deliveryPhoto: String,

  // Payment Info (Razorpay)
  isPaid: {
    type: Boolean,
    default: false
  },
  paidAt: Date,
  paymentStatus: {
    type: String,
    enum: ['Pending', 'Paid', 'Failed', 'Refunded'],
    default: 'Pending',
  },
  paymentMethod: {
    type: String,
    enum: ['COD', 'Online'],
    default: 'Online'
  },
  razorpayOrderId: String,
  razorpayPaymentId: String,
  razorpaySignature: String,
  paymentResult: {
    id: String,
    status: String,
    update_time: String,
    email_address: String,
  },

  deliveryAddress: {
    name: String,
    flatNo: String,
    apartment: String,
    address: String,
    landmark: String,
    city: String,
    state: String,
    pincode: String,
    phone: String,
    lat: Number,
    lng: Number,
  },

  deliveryInstructions: String,
}, {
  timestamps: true,
});

const Order = mongoose.model('Order', orderSchema);
module.exports = Order;
