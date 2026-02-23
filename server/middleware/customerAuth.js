const jwt = require('jsonwebtoken');

// Middleware to authenticate customers
exports.authenticate = (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '') || 
                  req.cookies?.customerToken ||
                  req.body?.token;

    if (!token) {
      return res.status(401).json({ message: 'لطفاً وارد شوید' });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret-key-change-in-production');
      
      if (decoded.type !== 'customer') {
        return res.status(403).json({ message: 'دسترسی غیرمجاز' });
      }

      req.customerId = decoded.customerId;
      next();
    } catch (err) {
      return res.status(401).json({ message: 'توکن نامعتبر یا منقضی شده است' });
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({ message: 'خطای احراز هویت' });
  }
};

