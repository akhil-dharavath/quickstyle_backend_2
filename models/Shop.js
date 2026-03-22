const mongoose = require('mongoose');

const shopSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
    },
    address: String
  },
  deliveryRadiusKm: {
    type: Number,
    required: true,
    default: 10
  },
  preparationTimeMin: {
    type: Number,
    required: true,
    default: 30
  },
  isActive: {
    type: Boolean,
    default: true
  },
  maxCapacity: {
    type: Number,
    default: 50
  },
  activeOrders: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
});

shopSchema.index({ location: '2dsphere' });

const Shop = mongoose.model('Shop', shopSchema);
module.exports = Shop;
