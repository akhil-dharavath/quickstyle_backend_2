const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { sendInviteEmail, sendOtpEmail } = require('../utils/emailService');
const Otp = require('../models/Otp');
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// FIX: sendTokenResponse sets cookie AND returns token in body for localStorage fallback.
// The middleware reads the Bearer header — keeping both until full cookie migration.
const sendTokenResponse = (res, user, statusCode = 200) => {
  const token = generateToken(user._id);
  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // FIX: reduced from 30d to 7d
  });
  res.status(statusCode).json({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    addresses: user.addresses,
    contactNumber: user.contactNumber,
    requiresPasswordChange: user.requiresPasswordChange,
    token, // kept for Bearer header auth (frontend reads from localStorage)
  });
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (user && (await bcrypt.compare(password, user.password))) {
      sendTokenResponse(res, user);
    } else {
      res.status(401);
      throw new Error('Invalid email or password');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const userExists = await User.findOne({ email });
    if (userExists) {
      res.status(400);
      throw new Error('User already exists');
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    // FIX: role is always hardcoded — never from req.body
    const user = await User.create({ name, email, password: hashedPassword, role: 'customer' });
    if (user) {
      sendTokenResponse(res, user, 201);
    } else {
      res.status(400);
      throw new Error('Invalid user data');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Invite a seller or delivery person
// @route   POST /api/auth/invite
// @access  Admin
const inviteUser = async (req, res, next) => {
  try {
    const { name, email, role } = req.body;
    if (!['seller', 'delivery'].includes(role)) {
      res.status(400);
      throw new Error('Invalid role for invite.');
    }
    const userExists = await User.findOne({ email });
    if (userExists) {
      res.status(400);
      throw new Error('User already exists');
    }

    // FIX: Use invite token link (not plaintext password in email)
    const inviteToken = crypto.randomBytes(32).toString('hex');
    const inviteTokenExpiry = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    // Dummy hashed password — user will set real password via invite link
    const dummyPassword = crypto.randomBytes(16).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(dummyPassword, salt);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      requiresPasswordChange: true,
      inviteToken,
      inviteTokenExpiry,
    });

    if (user) {
      const inviteLink = `${process.env.FRONTEND_URL}/set-password?token=${inviteToken}`;
      try {
        await sendInviteEmail(email, name, role, inviteLink);
      } catch (err) {
        console.error('Failed to send invite email:', err.message);
      }
      res.status(201).json({ message: 'User invited successfully. Email sent with setup link.' });
    } else {
      res.status(400);
      throw new Error('Invalid user data');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Set password from invite link
// @route   POST /api/auth/set-password
// @access  Public
const setPasswordFromInvite = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const user = await User.findOne({
      inviteToken: token,
      inviteTokenExpiry: { $gt: Date.now() },
    });
    if (!user) {
      res.status(400);
      throw new Error('Invalid or expired invite token');
    }
    // FIX: Enforce password strength — same rules as updateProfile
    const passwordStrengthRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])/;
    if (!password || password.length < 8 || !passwordStrengthRegex.test(password)) {
      res.status(400);
      throw new Error('Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character');
    }
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.inviteToken = undefined;
    user.inviteTokenExpiry = undefined;
    user.requiresPasswordChange = false;
    await user.save();
    res.json({ message: 'Password has been set successfully. You can now log in.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Google OAuth login/signup
// @route   POST /api/auth/google
// @access  Public
const googleAuth = async (req, res, next) => {
  // FIX: Outer catch now calls next(error) instead of re-throwing.
  // Re-throwing inside a catch block inside asyncHandler can cause double-response errors.
  try {
    const { credential } = req.body;
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email, name } = payload;

    let user = await User.findOne({ email });
    if (user) {
      if (!user.googleId) {
        user.googleId = googleId;
        await user.save();
      }
    } else {
      const dummyPassword = crypto.randomBytes(16).toString('hex');
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(dummyPassword, salt);
      user = await User.create({ name, email, password: hashedPassword, googleId, role: 'customer' });
    }

    sendTokenResponse(res, user);
  } catch (error) {
    console.error('Google Auth Error:', error.message);
    res.status(401);
    // FIX: call next(error) — do not re-throw inside catch
    next(new Error('Google Authentication Failed'));
  }
};

// @desc    Send Registration OTP
// @route   POST /api/auth/send-otp
// @access  Public
const sendRegistrationOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) { res.status(400); throw new Error('Email is required'); }
    const userExists = await User.findOne({ email });
    if (userExists) { res.status(400); throw new Error('User already exists'); }

    // FIX: Enforce 60-second per-email cooldown to prevent OTP flooding
    const recentOtp = await Otp.findOne({ email });
    if (recentOtp && recentOtp.lastOtpSentAt) {
      const secondsElapsed = (Date.now() - new Date(recentOtp.lastOtpSentAt).getTime()) / 1000;
      if (secondsElapsed < 60) {
        res.status(429);
        throw new Error(`Please wait ${Math.ceil(60 - secondsElapsed)} seconds before requesting another OTP`);
      }
    }

    const otpPlain = Math.floor(100000 + Math.random() * 900000).toString();
    // FIX: Store hashed OTP, not plaintext — protects against DB exposure
    const otpHash = await bcrypt.hash(otpPlain, 8);
    await Otp.deleteMany({ email });
    await Otp.create({ email, otp: otpHash, lastOtpSentAt: new Date() });
    await sendOtpEmail(email, otpPlain);
    res.status(200).json({ message: 'OTP sent successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Register a new user with OTP
// @route   POST /api/auth/register-otp
// @access  Public
const registerWithOtp = async (req, res, next) => {
  try {
    const { name, email, password, otp } = req.body;
    if (!name || !email || !password || !otp) {
      res.status(400);
      throw new Error('Please provide all details including OTP');
    }
    const userExists = await User.findOne({ email });
    if (userExists) { res.status(400); throw new Error('User already exists'); }

    // FIX: Compare against hashed OTP (plaintext OTPs are no longer stored)
    const otpRecord = await Otp.findOne({ email });
    if (!otpRecord) { res.status(400); throw new Error('Invalid or expired OTP'); }
    const isOtpValid = await bcrypt.compare(otp, otpRecord.otp);
    if (!isOtpValid) { res.status(400); throw new Error('Invalid or expired OTP'); }
    const validOtp = otpRecord;

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    // FIX: role always hardcoded to customer
    const user = await User.create({ name, email, password: hashedPassword, role: 'customer' });
    await Otp.deleteOne({ _id: validOtp._id });

    if (user) {
      sendTokenResponse(res, user, 201);
    } else {
      res.status(400);
      throw new Error('Invalid user data');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) { res.status(404); throw new Error('User not found'); }

    user.name = req.body.name || user.name;
    if (req.body.contactNumber !== undefined) {
      user.contactNumber = req.body.contactNumber;
    }
    if (req.body.addresses) {
      user.addresses = req.body.addresses;
    }
    if (req.body.password) {
      if (user.requiresPasswordChange) {
        const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        if (!passwordPattern.test(req.body.password)) {
          res.status(400);
          throw new Error('Password must contain at least 8 characters, one uppercase, one lowercase, one number and one special character.');
        }
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(req.body.password, salt);
      user.requiresPasswordChange = false;
    }

    const updatedUser = await user.save();
    sendTokenResponse(res, updatedUser);
  } catch (error) {
    next(error);
  }
};

// @desc    Request OTP to update Email
// @route   POST /api/auth/profile/email/request-otp
// @access  Private
const requestEmailUpdateOtp = async (req, res, next) => {
  try {
    const { newEmail } = req.body;
    if (!newEmail) { res.status(400); throw new Error('New email is required'); }
    const emailExists = await User.findOne({ email: newEmail });
    if (emailExists) { res.status(400); throw new Error('This email is already in use by another account.'); }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otp, 8);
    await Otp.deleteMany({ email: newEmail });
    await Otp.create({ email: newEmail, otp: otpHash });
    await sendOtpEmail(newEmail, otp);
    res.status(200).json({ message: 'OTP sent to new email' });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify OTP and update Email
// @route   POST /api/auth/profile/email/verify
// @access  Private
const verifyEmailUpdate = async (req, res, next) => {
  try {
    const { newEmail, otp } = req.body;
    const emailExists = await User.findOne({ email: newEmail });
    if (emailExists) { res.status(400); throw new Error('This email is already in use by another account.'); }
    const emailOtpRecord = await Otp.findOne({ email: newEmail });
    if (!emailOtpRecord) { res.status(400); throw new Error('Invalid or expired OTP'); }
    const isEmailOtpValid = await bcrypt.compare(otp, emailOtpRecord.otp);
    if (!isEmailOtpValid) { res.status(400); throw new Error('Invalid or expired OTP'); }
    const validOtp = emailOtpRecord;
    const user = await User.findById(req.user._id);
    user.email = newEmail;
    await user.save();
    await Otp.deleteOne({ _id: validOtp._id });
    sendTokenResponse(res, user);
  } catch (error) {
    next(error);
  }
};

// @desc    Request OTP to update Phone
// @route   POST /api/auth/profile/phone/request-otp
// @access  Private
const requestPhoneUpdateOtp = async (req, res, next) => {
  try {
    const { newPhone } = req.body;
    if (!newPhone) { res.status(400); throw new Error('New phone number is required'); }
    const phoneExists = await User.findOne({ contactNumber: newPhone });
    if (phoneExists) { res.status(400); throw new Error('This phone number is already in use by another account.'); }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otp, 8);
    await Otp.deleteMany({ email: newPhone });
    await Otp.create({ email: newPhone, otp: otpHash });
    const currentUser = await User.findById(req.user._id);
    if (currentUser.email) {
      await sendOtpEmail(currentUser.email, otp);
    }
    res.status(200).json({ message: 'OTP sent to your registered email' });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify OTP and update Phone
// @route   POST /api/auth/profile/phone/verify
// @access  Private
const verifyPhoneUpdate = async (req, res, next) => {
  try {
    const { newPhone, otp } = req.body;
    const phoneExists = await User.findOne({ contactNumber: newPhone });
    if (phoneExists) { res.status(400); throw new Error('This phone number is already in use by another account.'); }
    const validOtp = await Otp.findOne({ email: newPhone, otp });
    if (!validOtp) { res.status(400); throw new Error('Invalid or expired OTP'); }
    const user = await User.findById(req.user._id);
    user.contactNumber = newPhone;
    await user.save();
    await Otp.deleteOne({ _id: validOtp._id });
    sendTokenResponse(res, user);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  loginUser, registerUser, inviteUser, setPasswordFromInvite,
  googleAuth, sendRegistrationOtp, registerWithOtp, updateProfile,
  requestEmailUpdateOtp, verifyEmailUpdate, requestPhoneUpdateOtp, verifyPhoneUpdate
};
