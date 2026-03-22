const Product = require('../models/Product');

const jwt = require('jsonwebtoken');
const User = require('../models/User');

// @desc    Get all products
// @route   GET /api/products
// @access  Public
const getProducts = async (req, res, next) => {
    try {
        const { category, shopId, lat, lng, distance } = req.query;
        let query = { isActive: true };

        // Default to showing only approved products
        query.approvalStatus = 'approved';

        // Check if user is admin or seller directly to allow them to see all unapproved products
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            try {
                const token = req.headers.authorization.split(' ')[1];
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const user = await User.findById(decoded.id).select('role');
                if (user && user.role === 'admin') {
                    // Admins see all products regardless of approval status
                    delete query.approvalStatus;
                } else if (user && user.role === 'seller') {
                    // FIX: Sellers see approved products + their own unapproved ones only
                    // Previously: delete query.approvalStatus showed ALL products from all shops
                    const Shop = require('../models/Shop');
                    const sellerShop = await Shop.findOne({ owner: user._id });
                    if (sellerShop) {
                        delete query.approvalStatus;
                        query.$or = [
                            { approvalStatus: 'approved' },
                            { shopId: sellerShop._id } // own products regardless of status
                        ];
                    }
                }
            } catch (error) {
                // Ignore token verification errors, treat as public customer
            }
        }

        if (category) {
            query.category = category;
        }

        if (shopId) {
            query.shopId = shopId;
        } else if (lat && lng) {
            const Shop = require('../models/Shop');
            const radius = distance ? parseFloat(distance) : 15; // Default 15km
            const nearbyShops = await Shop.find({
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
            const nearbyShopIds = nearbyShops.map(shop => shop._id);
            query.shopId = { $in: nearbyShopIds };
        }

        const products = await Product.find(query).populate('shopId', 'name owner');
        res.json(products);
    } catch (error) {
        next(error);
    }
}

// @desc    Get product by ID
// @route   GET /api/products/:id
// @access  Public
const getProductById = async (req, res, next) => { 
    try {
        const product = await Product.findById(req.params.id);
        if (product) {
            res.json(product);
        } else {
            res.status(404);
            throw new Error('Product not found');
        }
    } catch (error) {
        next(error);
    }
}

// @desc    Create a product
// @route   POST /api/products
// @access  Private/Seller/Admin
const createProduct = async (req, res, next) => {
    try {
        const { name, description, images, price, category, stock, shopId } = req.body;

        const targetShopId = shopId || req.body.sellerId;
        
        // FIX: Ensure seller actually owns this shop before creating products for it
        if (req.user.role !== 'admin') {
            const Shop = require('../models/Shop');
            const shop = await Shop.findById(targetShopId);
            if (!shop || shop.owner.toString() !== req.user._id.toString()) {
                res.status(403);
                throw new Error('Not authorized to create products for this shop');
            }
        }

        const product = new Product({
            name,
            description,
            images,
            price,
            category,
            stock,
            shopId: targetShopId,
        });

        console.log("createProduct called with name:", name, "shopId:", shopId, "stock:", stock);

        const createdProduct = await product.save();
        console.log("Product created successfully:", createdProduct._id);
        res.status(201).json(createdProduct);
    } catch (error) {
        console.error("Error in createProduct:", error);
        next(error);
    }
}

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private/Seller/Admin
const updateProduct = async (req, res, next) => {
    console.log("updateProduct called for product:", req.params.id);
    try {
        const { name, description, images, price, category, stock, isActive } = req.body;
        const product = await Product.findById(req.params.id).populate('shopId');

        if (!product) {
            res.status(404);
            throw new Error('Product not found');
        }

        if (req.user.role !== 'admin') {
            const Shop = require('../models/Shop');
            const shop = await Shop.findOne({ owner: req.user._id });
            if (!shop || product.shopId._id.toString() !== shop._id.toString()) {
                res.status(403);
                throw new Error('Not authorized to modify this product');
            }
        }
            // FIX: Use undefined check instead of falsy (|| operator) so price=0
            // and empty strings can be explicitly set
            product.name = name !== undefined ? name : product.name;
            product.description = description !== undefined ? description : product.description;
            product.images = images !== undefined ? images : product.images;
            product.price = price !== undefined ? price : product.price;
            product.category = category !== undefined ? category : product.category;
            product.stock = stock !== undefined ? stock : product.stock;
            product.isActive = isActive !== undefined ? isActive : product.isActive;

            const updatedProduct = await product.save();
            console.log("Product updated successfully:", updatedProduct._id, "New stock:", updatedProduct.stock);
            res.json(updatedProduct);
    } catch (error) {
        next(error);
    }
}

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private/Seller/Admin
const deleteProduct = async (req, res, next) => {
    console.log("deleteProduct called for product:", req.params.id);
    try {
        const product = await Product.findById(req.params.id).populate('shopId');

        if (!product) {
            res.status(404);
            throw new Error('Product not found');
        }

        if (req.user.role !== 'admin') {
            const Shop = require('../models/Shop');
            const shop = await Shop.findOne({ owner: req.user._id });
            if (!shop || product.shopId._id.toString() !== shop._id.toString()) {
                res.status(403);
                throw new Error('Not authorized to modify this product');
            }
        }

        await product.deleteOne(); 
            console.log("Product deleted successfully:", req.params.id);
            res.json({ message: 'Product removed' });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
}
