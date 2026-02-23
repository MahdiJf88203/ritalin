import { io } from 'socket.io-client';
import Cookies from 'js-cookie';

function getSocketURL() {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    return process.env.NEXT_PUBLIC_SOCKET_URL;
  }

  if (typeof window !== 'undefined') {
    // Check if we're in development (localhost)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      // Use port 5000 for backend in development
      return 'http://localhost:5000';
    }
    // In production, use same origin
    return window.location.origin;
  }

  return 'http://localhost:5000';
}

export function createSocket(token = null) {
  // Try to get token from parameter, then staff token, then customer token
  const socketToken = token || Cookies.get('token') || Cookies.get('customerToken');
  
  return io(getSocketURL(), {
    auth: {
      token: socketToken
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 5
  });
}

export default createSocket;

