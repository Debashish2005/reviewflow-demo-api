const Database = require("better-sqlite3");

function createDatabase() {
  const database = new Database(":memory:");

  database.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL
    );

    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price REAL NOT NULL CHECK (price > 0),
      stock INTEGER NOT NULL CHECK (stock >= 0)
    );

    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      total REAL NOT NULL CHECK (total > 0),
      status TEXT NOT NULL DEFAULT 'pending',
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  const insertUser = database.prepare(
    "INSERT INTO users (id, name, email, password) VALUES (?, ?, ?, ?)"
  );
  insertUser.run(1, "Asha", "asha@example.com", "hashed-password-1");
  insertUser.run(2, "Ravi", "ravi@example.com", "hashed-password-2");

  const insertProduct = database.prepare(
    "INSERT INTO products (name, price, stock) VALUES (?, ?, ?)"
  );
  insertProduct.run("Mechanical Keyboard", 4500, 10);
  insertProduct.run("Wireless Mouse", 1800, 20);

  return database;
}

module.exports = { createDatabase };
