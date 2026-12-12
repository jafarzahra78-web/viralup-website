const { neon } = require("@neondatabase/serverless");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    const body = typeof req.body === "string"
      ? JSON.parse(req.body)
      : req.body;

    const { name, contact, service, profile, details, payment } = body || {};

    if (!name || !contact || !service) {
      return res.status(400).json({ error: "Missing required fields" });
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
      INSERT INTO orders (name, contact, service, profile, details, payment)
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

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Server error" });
  }
};
