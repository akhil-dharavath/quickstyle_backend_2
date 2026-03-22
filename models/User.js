const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
  },
  contactNumber: {
    type: String,
  },
  requiresPasswordChange: {
    type: Boolean,
    default: false
  },
  role: {
    type: String,
    enum: ['admin', 'seller', 'customer', 'delivery'],
    default: 'customer',
  },
  inviteToken: String,
  inviteTokenExpiry: Date,
  googleId: String,
  addresses: [{
    street: String,
    city: String,
    state: String,
    zip: String,
    country: String,
    isDefault: { type: Boolean, default: false }
  }],
  // Delivery Partner Specific Fields
  deliveryProfile: {
    isAvailable: { type: Boolean, default: false }, // Only for delivery_partner
    currentLocation: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] } // [lng, lat]
    },
    assignedOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    rating: { type: Number, default: 0 },
    totalDeliveries: { type: Number, default: 0 }
  }
}, {
  timestamps: true,
});

userSchema.index({ 'deliveryProfile.currentLocation': '2dsphere' });

const User = mongoose.model('User', userSchema);
module.exports = User;
