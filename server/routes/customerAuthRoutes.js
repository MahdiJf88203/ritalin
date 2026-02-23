const express = require('express');
const router = express.Router();
const { register, login, getCurrentCustomer } = require('../controllers/customerAuthController');
const { authenticate } = require('../middleware/customerAuth');
const { body } = require('express-validator');

// Register customer (public)
router.post('/register',
  [
    body('phoneNumber').notEmpty().withMessage('شماره تماس الزامی است')
      .matches(/^09\d{9}$/).withMessage('شماره تماس معتبر نیست'),
    body('password').isLength({ min: 6 }).withMessage('رمز عبور باید حداقل ۶ کاراکتر باشد'),
    body('email').optional().isEmail().withMessage('ایمیل معتبر نیست'),
    body('firstName').optional().notEmpty().withMessage('نام نمی‌تواند خالی باشد'),
    body('lastName').optional().notEmpty().withMessage('نام خانوادگی نمی‌تواند خالی باشد')
  ],
  register
);

// Login customer (public)
router.post('/login',
  [
    body('phoneNumber').notEmpty().withMessage('شماره تماس الزامی است'),
    body('password').notEmpty().withMessage('رمز عبور الزامی است')
  ],
  login
);

// Get current customer info (protected)
router.get('/me', authenticate, getCurrentCustomer);

module.exports = router;

