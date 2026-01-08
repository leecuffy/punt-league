export const initConnection = () => Promise.resolve(true);
export const endConnection = () => Promise.resolve();
export const getProducts = () => Promise.resolve([]);
export const getSubscriptions = () => Promise.resolve([]);
export const requestPurchase = () => Promise.resolve();
export const requestSubscription = () => Promise.resolve();
export const finishTransaction = () => Promise.resolve();
export const getPurchaseHistory = () => Promise.resolve([]);
export const getAvailablePurchases = () => Promise.resolve([]);

export const purchaseUpdatedListener = () => ({ remove: () => {} });
export const purchaseErrorListener = () => ({ remove: () => {} });

export const clearTransactionIOS = () => Promise.resolve();
export const clearProductsIOS = () => Promise.resolve();
export const validateReceiptIos = () => Promise.resolve({});
export const validateReceiptAndroid = () => Promise.resolve({});

export const PurchaseError = class PurchaseError extends Error {};

export const ProductPurchase = {};
export const Purchase = {};
export const Subscription = {};
export const SubscriptionPurchase = {};

export default {
  initConnection,
  endConnection,
  getProducts,
  getSubscriptions,
  requestPurchase,
  requestSubscription,
  finishTransaction,
  getPurchaseHistory,
  getAvailablePurchases,
  purchaseUpdatedListener,
  purchaseErrorListener,
};
