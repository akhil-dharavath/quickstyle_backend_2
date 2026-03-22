const Shop = require('../models/Shop');

// @desc    Get all shops or nearby shops
// @route   GET /api/shops
// @access  Public
const getShops = async (req, res, next) => {
  try {
    const { lat, lng, distance } = req.query;

    if (lat && lng) {
        // Geospatial query
        const radius = distance ? parseFloat(distance) : 15; // Default 15km
        const shops = await Shop.find({
            location: {
                $near: {
                    $geometry: {
                        type: "Point",
                        coordinates: [parseFloat(lng), parseFloat(lat)]
                    },
                    $maxDistance: radius * 1000 // Convert km to meters
                }
            },
            isActive: true
        });
        res.json(shops);
    } else {
        const shops = await Shop.find({ isActive: true });
        res.json(shops);
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get shop by ID
// @route   GET /api/shops/:id
// @access  Public
const getShopById = async (req, res, next) => {
    try {
        const shop = await Shop.findById(req.params.id);
        if (shop) {
            res.json(shop);
        } else {
            res.status(404);
            throw new Error('Shop not found');
        }
    } catch (error) {
        next(error);
    }
}

// @desc    Create a new shop
// @route   POST /api/shops
// @access  Private/Admin
const createShop = async (req, res, next) => {
    try {
        const { name, owner, location, deliveryRadiusKm, preparationTimeMin } = req.body;

        // FIX: Validate that the owner user exists and has role 'seller'
        const User = require('../models/User');
        const ownerUser = await User.findById(owner);
        if (!ownerUser) {
            res.status(400);
            throw new Error('Owner user not found');
        }
        if (ownerUser.role !== 'seller') {
            res.status(400);
            throw new Error('Owner must have the seller role');
        }

        const shop = new Shop({
            name,
            owner,
            location,
            deliveryRadiusKm,
            preparationTimeMin
        });

        const createdShop = await shop.save();
        res.status(201).json(createdShop);
    } catch (error) {
        next(error);
    }
}

// @desc Update shop
// @route PUT /api/shops/:id
// @access Private/Admin
const updateShop = async (req, res, next) => {
    try {
        const shop = await Shop.findById(req.params.id);

        if (shop) {
            shop.name = req.body.name || shop.name;
            shop.location = req.body.location || shop.location;
            shop.deliveryRadiusKm = req.body.deliveryRadiusKm || shop.deliveryRadiusKm;
            shop.preparationTimeMin = req.body.preparationTimeMin || shop.preparationTimeMin;
            shop.isActive = req.body.isActive !== undefined ? req.body.isActive : shop.isActive;

            const updatedShop = await shop.save();
            res.json(updatedShop);
        } else {
            res.status(404);
            throw new Error('Shop not found');
        }
    } catch (error) {
        next(error);
    }
}

// @desc    Get current user's shop
// @route   GET /api/shops/my-shop
// @access  Private/Seller
const getMyShop = async (req, res, next) => {
    try {
        const shop = await Shop.findOne({ owner: req.user._id });
        if (shop) {
            res.json(shop);
        } else {
            res.status(404);
            throw new Error('Shop not found');
        }
    } catch (error) {
        next(error);
    }
};

// @desc    Update current user's shop
// @route   PUT /api/shops/my-shop
// @access  Private/Seller
const updateMyShop = async (req, res, next) => {
    try {
        const shop = await Shop.findOne({ owner: req.user._id });

        if (shop) {
            shop.name = req.body.name || shop.name;
            shop.location = req.body.location || shop.location;
            shop.deliveryRadiusKm = req.body.deliveryRadiusKm || shop.deliveryRadiusKm;
            shop.preparationTimeMin = req.body.preparationTimeMin || shop.preparationTimeMin;
            shop.isActive = req.body.isActive !== undefined ? req.body.isActive : shop.isActive;

            const updatedShop = await shop.save();
            res.json(updatedShop);
        } else {
            res.status(404);
            throw new Error('Shop not found');
        }
    } catch (error) {
        next(error);
    }
};

module.exports = { getShops, getShopById, createShop, updateShop, getMyShop, updateMyShop };
