const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { validationResult } = require('express-validator');

// Login
exports.login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, password } = req.body;

    console.log('Login attempt for username:', username);

    const result = await pool.query(
      'SELECT * FROM users WHERE username = ? OR email = ?',
      [username, username]
    );

    console.log('Query result rows:', result.rows.length);

    if (result.rows.length === 0) {
      console.log('User not found:', username);
      return res.status(401).json({ message: 'نام کاربری یا رمز عبور اشتباه است' });
    }

    const user = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ message: 'نام کاربری یا رمز عبور اشتباه است' });
    }

    // Check if JWT_SECRET is set
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not set in environment variables');
      return res.status(500).json({ message: 'خطای پیکربندی سرور' });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      message: 'خطای سرور',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Register new staff (admin only)
exports.register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, email, password, role } = req.body;

    const existingUser = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message: 'کاربری با این اطلاعات از قبل وجود دارد' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (username, email, password, role) 
       VALUES (?, ?, ?, ?)`,
      [username, email, hashedPassword, role || 'staff']
    );
    
    // Get the inserted user ID from result
    const insertedId = result.rows[0]?.id || result.rows[0]?.lastInsertRowid;
    
    // Get the inserted user
    const insertedUser = await pool.query(
      'SELECT id, username, email, role FROM users WHERE id = ?',
      [insertedId]
    );

    if (!insertedUser.rows[0]) {
      return res.status(500).json({ message: 'خطا در ایجاد کاربر' });
    }

    res.status(201).json({
      message: 'کاربر با موفقیت ایجاد شد',
      user: insertedUser.rows[0]
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

