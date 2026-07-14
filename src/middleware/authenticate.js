function createAuthenticate(database) {
  return function authenticate(req, res, next) {
    const rawUserId = req.header("x-user-id");
    const userId = Number(rawUserId);

    if (!Number.isInteger(userId)) {
      return res.status(401).json({ error: "A valid x-user-id header is required" });
    }

    const user = database
      .prepare("SELECT id, name, email FROM users WHERE id = ?")
      .get(userId);

    if (!user) {
      return res.status(401).json({ error: "Unknown user" });
    }

    req.user = user;
    next();
  };
}

module.exports = { createAuthenticate };
