async function processPayment({ orderId, amount }) {
  await new Promise((resolve) => setTimeout(resolve, 5));

  if (!Number.isInteger(orderId) || amount <= 0) {
    throw new Error("Invalid payment request");
  }

  return {
    success: true,
    transactionId: `txn-${orderId}-${Date.now()}`,
  };
}

module.exports = { processPayment };
