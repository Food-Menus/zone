const APP_CONFIG = {
  // رقم الواتساب بالكود الدولي لمصر
  WHATSAPP_NUMBER: '201035637048',

  // رابط الـ Web App الخاص بشيت الطلبات (اللي نسخته من Deploy فوق)
  ORDERS_API_URL: 'https://script.google.com/macros/s/AKfycbw251YArGxBq84Tr6xxpftBvydftOBBzFIWcfPdbTgLTeUYwBKl6Ut7-SNjKTxpKwvg/exec',

  // رابط الـ Web App الخاص بشيت المنتجات (أو تقدر تسيب المنتجات التجريبية لحد ما تحط الرابط)
  PRODUCTS_API_URL: '',

  // مفتاح السلة في localStorage
  CART_STORAGE_KEY: 'store_cart_items_v1',

  // بيانات تجريبية بنفس هيكل شيت المنتجات بتاعك في حالة إنك لسه محطتش PRODUCTS_API_URL
  FALLBACK_PRODUCTS: [
    {
      id: 1001,
      name: 'برجر',
      price: 55,
      description: 'برجر شهي جداً محضر من أجود المكونات الطازجة.',
      ingredients: 'خبز - خس - جبن - خيار - طماطم - بيف بقري',
      mainImage: 'https://drive.google.com/uc?export=view&id=1ECJ9e__KvYm-uR7o0Bns7c00WVuX1O1o',
      subImage1: 'https://drive.google.com/uc?export=view&id=1B0q3i7EL55GqYeoLEGiiYBJYT11-wAMq',
      subImage2: 'https://drive.google.com/uc?export=view&id=1wpcGhKJIeqF02rHBPP5OF1_TPQwUiGir'
    }
  ]
};