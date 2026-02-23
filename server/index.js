const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// Set default JWT_SECRET if not provided (for development/testing only)
if (!process.env.JWT_SECRET) {
  console.warn('⚠️  WARNING: JWT_SECRET is not set. Using default secret (NOT SECURE FOR PRODUCTION)');
  process.env.JWT_SECRET = 'default-secret-key-change-in-production';
}

const authRoutes = require('./routes/authRoutes');
const patientRoutes = require('./routes/patientRoutes');
const documentRoutes = require('./routes/documentRoutes');
const chatRoutes = require('./routes/chatRoutes');
const customerAuthRoutes = require('./routes/customerAuthRoutes');
const { runBackup } = require('./utils/backup');

const app = express();
const PORT = process.env.PORT || 3000;
let serverStarted = false;
let httpServer;

const trustProxyLevel = process.env.TRUST_PROXY_LEVEL 
  ? parseInt(process.env.TRUST_PROXY_LEVEL, 10) || 1
  : 1;
app.set('trust proxy', trustProxyLevel);

function resolveFrontendOrigin() {
  if (process.env.FRONTEND_URL) {
    return process.env.FRONTEND_URL;
  }

  if (process.env.NEXT_PUBLIC_API_URL) {
    try {
      const apiUrl = new URL(process.env.NEXT_PUBLIC_API_URL);
      return `${apiUrl.protocol}//${apiUrl.host}`;
    } catch (error) {
      console.warn('Unable to parse NEXT_PUBLIC_API_URL:', process.env.NEXT_PUBLIC_API_URL, error.message);
    }
  }

  return 'http://localhost:3000';
}

const FRONTEND_ORIGIN = resolveFrontendOrigin();

// Middleware
app.use(helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? false : undefined,
  crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(morgan('dev'));
app.use(cors({
  origin: FRONTEND_ORIGIN,
  credentials: true
}));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: 'درخواست‌های بیش از حد. لطفاً بعداً تلاش کنید.'
});
app.use('/api/', limiter);

// Serve uploaded files
const uploadsPath = process.env.UPLOAD_DIR || path.join(__dirname, '../uploads');
app.use('/uploads', express.static(uploadsPath));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/customer-auth', customerAuthRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Serve Next.js static files in production
// Default to production if NODE_ENV is not set (assumes we're on a server)
const isProduction = process.env.NODE_ENV === 'production' || process.env.NODE_ENV !== 'development';
let nextApp, nextHandler;
if (isProduction) {
  try {
    // Check if Next.js build files exist in client directory
    const clientDir = path.join(__dirname, '../client');
    const clientNextDir = path.join(clientDir, '.next');

    console.log('Checking for Next.js build files in client directory...');
    console.log('Client dir exists:', fs.existsSync(clientDir));
    console.log('Client .next dir exists:', fs.existsSync(clientNextDir));

    if (!fs.existsSync(clientNextDir)) {
      console.error('❌ Next.js build directory not found:', clientNextDir);
      console.log('Available files in client directory:');
      try {
        console.log(fs.readdirSync(clientDir));
      } catch (e) {
        console.log('Could not read client directory:', e.message);
      }
      console.log('Please run: npm run build');
      setupFallbackRoutes();
      startServer();
      return;
    }

    console.log('✅ Found Next.js build files, initializing...');
    const nextJsDir = clientDir;

    const next = require('next');
    const dev = false;
    nextApp = next({ dev, dir: nextJsDir });
    nextHandler = nextApp.getRequestHandler();

    // Wait for Next.js to be ready, then start server
    nextApp.prepare().then(() => {
      console.log('Next.js is ready');
      
      // Serve static files from Next.js
      app.use('/_next', express.static(path.join(__dirname, '../client/.next')));

      // Serve public files
      app.use(express.static(path.join(__dirname, '../client/public')));
      
      // Handle all other routes with Next.js (must be last, before error handler)
      app.get('*', (req, res) => {
        try {
          return nextHandler(req, res);
        } catch (err) {
          console.error('Error in Next.js handler:', err);
          return res.status(500).json({
            message: 'خطای سرور',
            error: process.env.NODE_ENV === 'development' ? err.message : undefined
          });
        }
      });

      // Error handling middleware (must be after all routes)
      app.use((err, req, res, next) => {
        console.error('Error:', err);
        res.status(err.status || 500).json({
          message: err.message || 'خطای سرور',
          error: process.env.NODE_ENV === 'development' ? err : {}
        });
      });

      // Start server after Next.js is ready
      startServer();
    }).catch((err) => {
      console.error('Error preparing Next.js:', err);
      console.error('Stack:', err.stack);
      // Fallback: start server without Next.js
      console.log('Starting server without Next.js...');
      setupFallbackRoutes();
      startServer();
    });
  } catch (err) {
    console.error('Error loading Next.js:', err);
    console.error('Stack:', err.stack);
    // Fallback: start server without Next.js
    console.log('Starting server without Next.js...');
    setupFallbackRoutes();
    startServer();
  }
} else {
  // In development, just return a message for root route
  app.get('/', (req, res) => {
    res.json({ 
      message: 'Development mode: Frontend is running on http://localhost:3000',
      api: 'API is available at /api/*'
    });
  });
  
  // Error handling middleware
  app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
      message: err.message || 'خطای سرور',
      error: process.env.NODE_ENV === 'development' ? err : {}
    });
  });
  
  // Start server immediately in development
  startServer();
}

// Fallback routes if Next.js fails to load
function setupFallbackRoutes() {
  app.get('/', (req, res) => {
    res.status(500).json({ 
      message: 'خطا در بارگذاری برنامه. لطفاً لاگ‌های سرور را بررسی کنید.',
      error: 'Next.js failed to initialize'
    });
  });
  
  // Error handling middleware
  app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
      message: err.message || 'خطای سرور',
      error: process.env.NODE_ENV === 'development' ? err : {}
    });
  });
}

// Start server function
function startServer() {
  if (serverStarted) {
    console.log('Server already started, skipping...');
    return;
  }
  serverStarted = true;
  
  httpServer = require('http').createServer(app);
  
  // Initialize WebSocket server
  const ChatServer = require('./websocket/chatServer');
  const chatServer = new ChatServer(httpServer);
  app.set('chatServer', chatServer);
  
  httpServer.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    
    // Schedule automatic backups (daily at 2 AM)
    if (process.env.ENABLE_AUTO_BACKUP === 'true') {
      const scheduleBackup = () => {
        const now = new Date();
        const nextBackup = new Date(now);
        nextBackup.setHours(2, 0, 0, 0);
        if (nextBackup <= now) {
          nextBackup.setDate(nextBackup.getDate() + 1);
        }
        
        const msUntilBackup = nextBackup - now;
        setTimeout(() => {
          runBackup();
          setInterval(runBackup, 24 * 60 * 60 * 1000); // Daily
        }, msUntilBackup);
      };
      
      scheduleBackup();
      console.log('Automatic backup scheduled');
    }
  });
}

module.exports = app;

