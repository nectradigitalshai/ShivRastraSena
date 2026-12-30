// Pluggable Future Payment Gateway Adapter
// Per SRS Sec 6 & 25: Online payment is DISABLED by default.
const { getSetting } = require('../middleware/auth');

function getPaymentConfig() {
  const enabledFlag = getSetting('online_payment_enabled', process.env.ONLINE_PAYMENT_ENABLED || 'false') === 'true';
  return {
    onlinePaymentEnabled: enabledFlag,
    provider: enabledFlag ? (process.env.PAYMENT_GATEWAY_PROVIDER || 'RAZORPAY') : 'DISABLED',
    supportedFutureMethods: ['UPI', 'CARD', 'NETBANKING', 'WALLET'],
    supportedPurposes: ['FINAL_MEMBERSHIP_FEE', 'MEMBERSHIP_RENEWAL', 'VOLUNTARY_DONATION', 'EVENT_FEE'],
    notice: enabledFlag
      ? 'Online payment gateway is active.'
      : 'ऑनलाइन भुगतान सुविधा वर्तमान में बंद है। भुगतान आर्किटेक्चर भविष्य के लिए तैयार है। / Online payment is currently disabled; gateway architecture is ready for future activation.',
  };
}

module.exports = { getPaymentConfig };
