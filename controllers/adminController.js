const AdminSettings = require('../models/AdminSettings');
const Product = require('../models/Product');
const User = require('../models/User');
const Order = require('../models/Order');
const Shop = require('../models/Shop');

const getAdminSettings = async (req, res, next) => {
  try {
    let settings = await AdminSettings.findOne();
    if (!settings) settings = await AdminSettings.create({});
    res.json(settings);
  } catch (error) { next(error); }
};

const updateAdminSettings = async (req, res, next) => {
  try {
    let settings = await AdminSettings.findOne();
    if (!settings) settings = await AdminSettings.create({});
    settings.globalDeliveryRadiusMultiplier = req.body.globalDeliveryRadiusMultiplier || settings.globalDeliveryRadiusMultiplier;
    settings.surgeMode = req.body.surgeMode || settings.surgeMode;
    settings.platformFeePercent = req.body.platformFeePercent || settings.platformFeePercent;
    const updatedSettings = await settings.save();
    res.json(updatedSettings);
  } catch (error) { next(error); }
};

const getPendingProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ approvalStatus: 'pending' }).populate('shopId', 'name');
    res.json(products);
  } catch (error) { next(error); }
};

const approveProduct = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      res.status(400); throw new Error('Invalid status');
    }
    const product = await Product.findById(req.params.id);
    if (!product) { res.status(404); throw new Error('Product not found'); }
    product.approvalStatus = status;
    const updatedProduct = await product.save();
    res.json(updatedProduct);
  } catch (error) { next(error); }
};

const getDashboardStats = async (req, res, next) => {
  try {
    const totalOrders = await Order.countDocuments();
    const totalUsers = await User.countDocuments({ role: 'customer' });

    const statusAgg = await Order.aggregate([
      { $group: { _id: '$deliveryStatus', count: { $sum: 1 } } }
    ]);
    const orderStatusData = statusAgg.map(s => ({
      name: s._id || 'Pending',
      value: s.count
    }));

    const revenueAgg = await Order.aggregate([
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const totalRevenue = revenueAgg[0]?.total || 0;
    const totalSellers = await Shop.countDocuments();
    const topProducts = await Product.find({ approvalStatus: 'approved' })
      .sort({ createdAt: -1 }).limit(5);

    const last7Days = new Date();
    last7Days.setDate(last7Days.getDate() - 7);
    const dailySales = await Order.aggregate([
      { $match: { createdAt: { $gte: last7Days } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, sales: { $sum: '$totalAmount' } } },
      { $sort: { _id: 1 } }
    ]);

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let chartData = dailySales.map(d => {
      const date = new Date(d._id);
      return { name: days[date.getDay()], sales: d.sales };
    });
    if (chartData.length === 0) {
      chartData = days.map(day => ({ name: day, sales: 0 }));
    }

    // FIX: populate userId so AdminOrders table shows customer name instead of raw ID
    const recentOrders = await Order.find()
      .populate('userId', 'name email')
      .populate('shopId', 'name')
      .sort({ createdAt: -1 })
      .limit(10)
      .select('_id totalAmount deliveryStatus status createdAt userId shopId');

    res.json({
      totalOrders, totalRevenue, totalSellers, totalUsers,
      avgDeliveryTime: '42m',
      topProducts, chartData, orderStatusData, recentOrders
    });
  } catch (error) { next(error); }
};

// FIX: getAllOrders for admin orders page - populates customer + shop names
const getAllOrders = async (req, res, next) => {
  try {
    const orders = await Order.find()
      .populate('userId', 'name email contactNumber')
      .populate('shopId', 'name')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) { next(error); }
};

const getUsers = async (req, res, next) => {
  try {
    const users = await User.find({}).select('-password');
    res.json(users);
  } catch (error) { next(error); }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('User not found'); }
    user.status = user.status === 'Blocked' ? 'Active' : 'Blocked';
    const updatedUser = await user.save();
    res.json(updatedUser);
  } catch (error) { next(error); }
};

const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('User not found'); }
    await user.deleteOne();
    res.json({ message: 'User removed' });
  } catch (error) { next(error); }
};

const getActiveDeliveries = async (req, res, next) => {
  try {
    const activeOrders = await Order.find({
      deliveryStatus: { $in: ['Confirmed', 'Picked Up', 'Out for Delivery', 'Ready for Pickup', 'On the way'] }
    }).populate('assignedDeliveryPersonId', 'name deliveryProfile');
    res.json(activeOrders);
  } catch (error) { next(error); }
};

const getDeliveryPersons = async (req, res, next) => {
  try {
    const deliveryPersons = await User.find({ role: 'delivery' }).select('-password');
    res.json(deliveryPersons);
  } catch (error) { next(error); }
};

const deleteDeliveryPerson = async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, role: 'delivery' });
    if (!user) { res.status(404); throw new Error('Delivery person not found'); }
    await user.deleteOne();
    res.json({ message: 'Delivery person removed' });
  } catch (error) { next(error); }
};

module.exports = {
  getAdminSettings, updateAdminSettings, getPendingProducts, approveProduct,
  getUsers, toggleUserStatus, deleteUser, getDashboardStats, getAllOrders,
  getActiveDeliveries, getDeliveryPersons, deleteDeliveryPerson
};
