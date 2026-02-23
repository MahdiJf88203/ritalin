import Cookies from 'js-cookie';

// Staff auth
export const setAuthToken = (token) => {
  Cookies.set('token', token, { expires: 7 });
};

export const getAuthToken = () => {
  return Cookies.get('token');
};

export const removeAuthToken = () => {
  Cookies.remove('token');
};

export const isAuthenticated = () => {
  return !!getAuthToken();
};

// Customer auth
export const setCustomerToken = (token) => {
  Cookies.set('customerToken', token, { expires: 30 });
};

export const getCustomerToken = () => {
  return Cookies.get('customerToken');
};

export const removeCustomerToken = () => {
  Cookies.remove('customerToken');
};

export const isCustomerAuthenticated = () => {
  return !!getCustomerToken();
};

export const setCustomerInfo = (customer) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('customerInfo', JSON.stringify(customer));
  }
};

export const getCustomerInfo = () => {
  if (typeof window !== 'undefined') {
    const info = localStorage.getItem('customerInfo');
    return info ? JSON.parse(info) : null;
  }
  return null;
};

export const removeCustomerInfo = () => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('customerInfo');
  }
};
