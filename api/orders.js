const { neon } = require("@neondatabase/serverless");

module.exports = async (req, res) => {
  try {
    const sql = neon(process.env.DATABASE_URL);

    // عرض الطلبات للإدارة فقط
    if (req.method === "GET") {
      const password = req.headers["x-admin-password"];

      if (!process.env.ADMIN_PASSWORD ||
          password !== process.env.ADMIN_PASSWORD) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const orders = await sql`
        SELECT * FROM orders
        ORDER BY created_at DESC
      `;

      res.setHeader("Cache-Control", "no-store");

      return res.status(200).json({
        success: true,
        orders
      });
    }

    // استقبال طلبات الزبائن
    if (req.method === "POST") {
      const body = typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body;

      const { name, contact, service, profile, details, payment } = body || {};

      if (!name || !contact || !service) {
        return res.status(400).json({
          error: "Missing required fields"
        });
      }

      await sql`
        CREATE TABLE IF NOT EXISTS orders (
          id BIGSERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          contact TEXT NOT NULL,
          service TEXT NOT NULL,
          profile TEXT,
          details TEXT,
          payment TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `;

      const result = await sql`
        INSERT INTO orders
        (name, contact, service, profile, details, payment)
        VALUES (
          ${name}, ${contact}, ${service},
          ${profile || ""},
          ${details || ""},
          ${payment || ""}
        )
        RETURNING id
      `;

      return res.status(201).json({
        success: true,
        orderId: result[0].id
      });
    }

    return res.status(405).json({
      error: "Method not allowed"
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      error: "Server error"
    });
  }
};
