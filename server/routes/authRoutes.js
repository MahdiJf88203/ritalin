const express = require('express');
const router = express.Router();
const { login, register } = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');
const { body } = require('express-validator');

// Login
router.post('/login',
  [
    body('username').notEmpty().withMessage('نام کاربری الزامی است'),
    body('password').notEmpty().withMessage('رمز عبور الزامی است')
  ],
  login
);

// Register (admin only)
router.post('/register',
  authenticate,
  authorize('admin'),
  [
    body('username').notEmpty().withMessage('نام کاربری الزامی است'),
    body('email').isEmail().withMessage('ایمیل معتبر نیست'),
    body('password').isLength({ min: 6 }).withMessage('رمز عبور باید حداقل ۶ کاراکتر باشد'),
    body('role').optional().isIn(['admin', 'staff']).withMessage('نقش نامعتبر است')
  ],
  register
);

module.exports = router;

