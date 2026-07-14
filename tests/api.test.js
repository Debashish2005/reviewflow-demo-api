const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../src/app");

function authenticated(httpRequest, userId = 1) {
  return httpRequest.set("x-user-id", String(userId));
}

async function createOrder(app, userId = 1) {
  const response = await authenticated(
    request(app).post("/orders").send({ productId: 1, quantity: 2 }),
    userId
  );
  assert.equal(response.status, 201);
  return response.body;
}

test("health endpoint reports success", async () => {
  const response = await request(createApp()).get("/health");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok", version: "1.0.0" });
});

test("profile response never exposes the stored password", async () => {
  const response = await authenticated(request(createApp()).get("/users/me"));
  assert.equal(response.status, 200);
  assert.equal(response.body.email, "asha@example.com");
  assert.equal(Object.hasOwn(response.body, "password"), false);
});

test("product creation rejects a negative price", async () => {
  const response = await authenticated(
    request(createApp()).post("/products").send({
      name: "Unsafe Product",
      price: -50,
      stock: 4,
    })
  );
  assert.equal(response.status, 400);
});

test("product search treats SQL syntax as ordinary search text", async () => {
  const response = await request(createApp())
    .get("/products")
    .query({ search: "%' OR 1=1 --" });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, []);
});

test("a user cannot delete another user's order", async () => {
  const app = createApp();
  const order = await createOrder(app, 1);

  const forbiddenDelete = await authenticated(
    request(app).delete(`/orders/${order.id}`),
    2
  );
  assert.equal(forbiddenDelete.status, 404);

  const ownerDelete = await authenticated(
    request(app).delete(`/orders/${order.id}`),
    1
  );
  assert.equal(ownerDelete.status, 204);
});

test("payment waits for the processor before marking the order paid", async () => {
  let processorFinished = false;
  const app = createApp({
    paymentProcessor: async ({ orderId }) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      processorFinished = true;
      return { success: true, transactionId: `test-${orderId}` };
    },
  });
  const order = await createOrder(app);

  const response = await authenticated(
    request(app).post(`/orders/${order.id}/pay`)
  );

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "paid");
  assert.equal(processorFinished, true);
});

test("failed payment does not mark the order paid", async () => {
  const app = createApp({
    paymentProcessor: async () => {
      throw new Error("Provider timeout");
    },
  });
  const order = await createOrder(app);

  const response = await authenticated(
    request(app).post(`/orders/${order.id}/pay`)
  );

  assert.equal(response.status, 502);
  assert.deepEqual(response.body, { error: "Payment service unavailable" });
});
