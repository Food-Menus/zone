const APP_CONFIG = {
  STORE_NAME: 'ZONE',
  // رقم الواتساب بالكود الدولي لمصر (بدون + أو مسافات)
  WHATSAPP_NUMBER: '201035637048',
  // الرقم المحلي للعرض والنسخ
  STORE_PHONE_DISPLAY: '01035637048',

  // روابط الـ API
  AUTH_API_URL: 'https://script.google.com/macros/s/AKfycbwMgbCRV8ejHE-v0rBPqVyMtFQcEaI_i_ITqpbU84uDzk-dPS04SJgMqQgfzTl0Px4/exec',
  ORDERS_API_URL: 'https://script.google.com/macros/s/AKfycbw251YArGxBq84Tr6xxpftBvydftOBBzFIWcfPdbTgLTeUYwBKl6Ut7-SNjKTxpKwvg/exec',
  PRODUCTS_API_URL: 'https://script.google.com/macros/s/AKfycbwiGVBrYhh6ufl_khDaKFP7RFosbmqCHtkrcMnByx0Qrgfl9GS-VQLjTkqKwD7-Sw/exec',
  OFFERS_API_URL: 'https://script.google.com/macros/s/AKfycbwowz3CkoQtuu0AhlizVp0Ki4nuhVizqN2SBa_KLyb5NhuKW5WdKkQyD65CuabcZllE/exec',

  // معرفات القراءة السريعة للمنيو وتتبع الطلبات
  PRODUCTS_SHEET_ID: '1Zr-COgmtefu55nXgQJFWnrDVu1lFWfPmPOUEw20tGFY',
  PRODUCTS_SHEET_NAME: '',
  OFFERS_SHEET_ID: '1wF2H7xOHYxc76Bcr46njqtHoWND_ABqoaT7vqOym4K8',
  OFFERS_SHEET_NAME: '',
  ORDERS_SHEET_ID: '1oI6ge8ZVPZllj6C21pqjLM8zUcOp2OKxFp96s88VqKk',

  // مفاتيح التخزين
  CART_STORAGE_KEY: 'zone_cart_items_v1',
  SESSION_STORAGE_KEY: 'auth_session',
  AUTO_REFRESH_MS: 15000
};

// دوال مساعدة مشتركة للجلسة
window.getAuthSession = function () {
  try {
    return JSON.parse(sessionStorage.getItem(APP_CONFIG.SESSION_STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
};

window.getAuthToken = function () {
  const session = window.getAuthSession();
  return session && session.token ? session.token : '';
};


