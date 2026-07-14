const express = require("express");
const { createDatabase } = require("./database");
const { createAuthenticate } = require("./middleware/authenticate");
const { processPayment } = require("./services/paymentService");

function createApp({ database = createDatabase(), paymentProcessor = processPayment } = {}) {
  const app = express();
  const authenticate = createAuthenticate(database);

  app.use(express.json({ limit: "32kb" }));

  app.get("/health", (req, res) => {
    res.json({ status: "ok", version: "1.0.0" });
  });

  app.get("/users/me", authenticate, (req, res) => {
    res.json(req.user);
  });

  app.get("/products", (req, res) => {
    const search = String(req.query.search ?? "").trim();

    if (!search) {
      const products = database
        .prepare("SELECT id, name, price, stock FROM products ORDER BY id")
        .all();
      return res.json(products);
    }

    const products = database
      .prepare(
        "SELECT id, name, price, stock FROM products WHERE name LIKE ? ORDER BY id"
      )
      .all(`%${search}%`);

    res.json(products);
  });

  app.post("/products", authenticate, (req, res) => {
    const name = String(req.body.name ?? "").trim();
    const price = Number(req.body.price);
    const stock = Number(req.body.stock);

    if (!name || !Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: "Name and a positive price are required" });
    }

    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ error: "Stock must be a non-negative integer" });
    }

    const result = database
      .prepare("INSERT INTO products (name, price, stock) VALUES (?, ?, ?)")
      .run(name, price, stock);

    const product = database
      .prepare("SELECT id, name, price, stock FROM products WHERE id = ?")
      .get(result.lastInsertRowid);

    res.status(201).json(product);
  });

  app.post("/orders", authenticate, (req, res) => {
    const productId = Number(req.body.productId);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ error: "Valid productId and quantity are required" });
    }

    const createOrder = database.transaction(() => {
      const product = database
        .prepare("SELECT id, price, stock FROM products WHERE id = ?")
        .get(productId);

      if (!product) {
        const error = new Error("Product not found");
        error.statusCode = 404;
        throw error;
      }

      if (product.stock < quantity) {
        const error = new Error("Insufficient stock");
        error.statusCode = 409;
        throw error;
      }

      database
        .prepare("UPDATE products SET stock = stock - ? WHERE id = ?")
        .run(quantity, productId);

      const result = database
        .prepare(
          "INSERT INTO orders (user_id, product_id, quantity, total) VALUES (?, ?, ?, ?)"
        )
        .run(req.user.id, productId, quantity, product.price * quantity);

      return database.prepare("SELECT * FROM orders WHERE id = ?").get(result.lastInsertRowid);
    });

    try {
      const order = createOrder();
      res.status(201).json(order);
    } catch (error) {
      res.status(error.statusCode ?? 500).json({ error: error.message });
    }
  });

  app.delete("/orders/:id", authenticate, (req, res) => {
    const orderId = Number(req.params.id);

    if (!Number.isInteger(orderId)) {
      return res.status(400).json({ error: "Invalid order ID" });
    }

    const result = database
      .prepare("DELETE FROM orders WHERE id = ? AND user_id = ?")
      .run(orderId, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: "Order not found" });
    }

    res.status(204).send();
  });

  app.post("/orders/:id/pay", authenticate, async (req, res) => {
    const orderId = Number(req.params.id);
    const order = database
      .prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?")
      .get(orderId, req.user.id);

    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    if (order.status === "paid") {
      return res.status(409).json({ error: "Order is already paid" });
    }

    try {
      const payment = await paymentProcessor({ orderId: order.id, amount: order.total });

      if (!payment.success) {
        return res.status(502).json({ error: "Payment was declined" });
      }

      database.prepare("UPDATE orders SET status = 'paid' WHERE id = ?").run(order.id);

      res.json({
        orderId: order.id,
        status: "paid",
        transactionId: payment.transactionId,
      });
    } catch (error) {
      res.status(502).json({ error: "Payment service unavailable" });
    }
  });

  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  return app;
}

module.exports = { createApp };
