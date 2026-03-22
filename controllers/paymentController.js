const Razorpay = require('razorpay');
const crypto = require('crypto');
const Order = require('../models/Order');
const Product = require('../models/Product');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// @desc    Get Razorpay Key ID
// @route   GET /api/payment/key
// @access  Private
const getRazorpayKey = async (req, res) => {
  res.json({ key: process.env.RAZORPAY_KEY_ID });
};

// @desc    Create Razorpay Order
// @route   POST /api/payment/create-order
// @access  Private
const createPaymentOrder = async (req, res, next) => {
  try {
    const { amount, currency = 'INR', receipt, orderId } = req.body;

    if (!amount || amount <= 0) {
      res.status(400);
      throw new Error('Invalid payment amount');
    }

    const options = {
      amount: Math.round(amount * 100), // Amount in paise, ensure integer
      currency,
      receipt,
      notes: {
        orderId: orderId
      }
    };

    const order = await razorpay.orders.create(options);

    await Order.findByIdAndUpdate(orderId, {
      razorpayOrderId: order.id
    });

    res.json(order);
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Razorpay Payment
// @route   POST /api/payment/verify
// @access  Private
const verifyPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderId) {
      res.status(400);
      throw new Error('Missing payment verification parameters');
    }

    const body = razorpay_order_id + "|" + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    const isAuthentic = expectedSignature === razorpay_signature;

    if (isAuthentic) {
      try {
        // Find the order
        const order = await Order.findById(orderId);

        if (!order) {
          res.status(404);
          throw new Error('Order not found to update payment');
        }

        if (order.razorpayOrderId !== razorpay_order_id) {
          res.status(400);
          throw new Error('Razorpay order mismatch');
        }

        // Prevent duplicate processing
        if (order.isPaid) {
          return res.status(200).json({
            success: true,
            message: 'Payment was already verified previously'
          });
        }

        // Ensure the payment belongs to the logged in user
        if (order.userId.toString() !== req.user._id.toString()) {
          res.status(403);
          throw new Error('Not authorized to verify payment for this order');
        }

        const productsToUpdate = [];
        for (const item of order.items) {
          const product = await Product.findById(item.productId);

          if (!product || product.stock < item.quantity) {
            res.status(400);
            throw new Error(`Stock issue during payment for ${item.name}`);
          }
          productsToUpdate.push({ product, quantity: item.quantity });
        }

        // FIX: Deduct using atomic $inc to prevent race conditions during high concurrency
        for (const update of productsToUpdate) {
          await Product.updateOne(
            { _id: update.product._id },
            { $inc: { stock: -update.quantity } }
          );
        }

        // Update Order Status
        order.isPaid = true;
        order.paidAt = Date.now();
        order.paymentStatus = 'Paid';
        order.razorpayPaymentId = razorpay_payment_id;
        order.razorpayOrderId = razorpay_order_id;
        order.razorpaySignature = razorpay_signature;

        await order.save();

        res.json({ success: true, message: 'Payment verified and order updated' });
      } catch (err) {
        try {
          const payment = await razorpay.payments.fetch(razorpay_payment_id);
          if (payment.status === 'captured') {
            await razorpay.payments.refund(razorpay_payment_id);
            console.log('Refund initiated for captured payment:', razorpay_payment_id);
          } else {
            console.log('Payment not captured, no refund needed. Status:', payment.status);
          }
        } catch (refundErr) {
          console.error('Refund attempt failed:', refundErr.message);
        }

        res.status(500);
        throw new Error("Payment failed after capture. Refund initiated.");
      }
    } else {
      res.status(400);
      throw new Error('Invalid payment signature exactly. Potential fraud attempt.');
    }
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  getRazorpayKey
};
