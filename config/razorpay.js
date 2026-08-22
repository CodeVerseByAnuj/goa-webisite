const crypto = require("crypto");
const siteSettings = require("./siteSettings");

function razorpayEnabled() {
  siteSettings.applyRuntimeEnv();
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function getRazorpayKeyId() {
  siteSettings.applyRuntimeEnv();
  return process.env.RAZORPAY_KEY_ID || "";
}

async function createRazorpayOrder({ amountPaise, receipt, notes }) {
  siteSettings.applyRuntimeEnv();
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay keys missing");
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const body = JSON.stringify({
    amount: amountPaise,
    currency: "INR",
    receipt,
    notes: notes || {}
  });

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json"
    },
    body
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error && data.error.description ? data.error.description : "Order create failed");
  }
  return data;
}

function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const payload = `${orderId}|${paymentId}`;
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(payload)
    .digest("hex");
  return expected === signature;
}

module.exports = {
  razorpayEnabled,
  getRazorpayKeyId,
  createRazorpayOrder,
  verifyRazorpaySignature
};
