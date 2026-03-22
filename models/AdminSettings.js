const mongoose = require('mongoose');

const adminSettingsSchema = new mongoose.Schema({
  globalDeliveryRadiusMultiplier: {
    type: Number,
    default: 1.0,
  },
  surgeMode: {
    isActive: { type: Boolean, default: false },
    multiplier: { type: Number, default: 1.0 }
  },
  platformFeePercent: {
    type: Number,
    default: 5.0,
  }
}, {
  timestamps: true,
});

const AdminSettings = mongoose.model('AdminSettings', adminSettingsSchema);
module.exports = AdminSettings;
