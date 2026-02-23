const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { validationResult } = require('express-validator');

// Register customer
exports.register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { phoneNumber, email, password, firstName, lastName } = req.body;

    // Check if customer already exists
    const existingCustomer = await pool.query(
      'SELECT id FROM customers WHERE phone_number = ? OR email = ?',
      [phoneNumber, email || '']
    );

    if (existingCustomer.rows.length > 0) {
      return res.status(400).json({ message: 'شماره تماس یا ایمیل از قبل ثبت شده است' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO customers (phone_number, email, password, first_name, last_name) 
       VALUES (?, ?, ?, ?, ?)`,
      [phoneNumber, email || null, hashedPassword, firstName || null, lastName || null]
    );
    
    // Get the inserted customer ID
    const insertedId = result.rows[0]?.id || result.rows[0]?.lastInsertRowid;
    
    // Get the inserted customer
    const insertedCustomer = await pool.query(
      'SELECT id, phone_number, email, first_name, last_name FROM customers WHERE id = ?',
      [insertedId]
    );

    if (!insertedCustomer.rows[0]) {
      return res.status(500).json({ message: 'خطا در ثبت‌نام' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { customerId: insertedId, type: 'customer' },
      process.env.JWT_SECRET || 'default-secret-key-change-in-production',
      { expiresIn: process.env.JWT_EXPIRE || '30d' }
    );

    res.status(201).json({
      message: 'ثبت‌نام با موفقیت انجام شد',
      token,
      customer: {
        id: insertedCustomer.rows[0].id,
        phoneNumber: insertedCustomer.rows[0].phone_number,
        email: insertedCustomer.rows[0].email,
        firstName: insertedCustomer.rows[0].first_name,
        lastName: insertedCustomer.rows[0].last_name
      }
    });
  } catch (error) {
    console.error('Customer register error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

// Login customer
exports.login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { phoneNumber, password } = req.body;

    const result = await pool.query(
      'SELECT * FROM customers WHERE phone_number = ?',
      [phoneNumber]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'شماره تماس یا رمز عبور اشتباه است' });
    }

    const customer = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, customer.password);

    if (!isPasswordValid) {
      return res.status(401).json({ message: 'شماره تماس یا رمز عبور اشتباه است' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { customerId: customer.id, type: 'customer' },
      process.env.JWT_SECRET || 'default-secret-key-change-in-production',
      { expiresIn: process.env.JWT_EXPIRE || '30d' }
    );

    res.json({
      token,
      customer: {
        id: customer.id,
        phoneNumber: customer.phone_number,
        email: customer.email,
        firstName: customer.first_name,
        lastName: customer.last_name
      }
    });
  } catch (error) {
    console.error('Customer login error:', error);
    res.status(500).json({ 
      message: 'خطای سرور',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get current customer info
exports.getCurrentCustomer = async (req, res) => {
  try {
    const customerId = req.customerId;

    const result = await pool.query(
      'SELECT id, phone_number, email, first_name, last_name, created_at FROM customers WHERE id = ?',
      [customerId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'مشتری یافت نشد' });
    }

    const customer = result.rows[0];
    res.json({
      id: customer.id,
      phoneNumber: customer.phone_number,
      email: customer.email,
      firstName: customer.first_name,
      lastName: customer.last_name,
      createdAt: customer.created_at
    });
  } catch (error) {
    console.error('Get customer error:', error);
    res.status(500).json({ message: 'خطای سرور' });
  }
};

