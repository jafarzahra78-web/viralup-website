const { neon } = require("@neondatabase/serverless");

module.exports = async (req, res) => {
  try {
    const sql = neon(process.env.DATABASE_URL);

    // إضافة عمود الحالة إذا لم يكن موجوداً
    await sql`
      ALTER TABLE orders
      ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'جديد'
    `;

    // التحقق من كلمة سر الإدارة
    const checkAdmin = () => {
      return req.headers["x-admin-password"] === process.env.ADMIN_PASSWORD
        && !!process.env.ADMIN_PASSWORD;
    };

    // عرض الطلبات
    if (req.method === "GET") {
      if (!checkAdmin()) {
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

    // تحديث حالة طلب
    if (req.method === "PATCH") {
      if (!checkAdmin()) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const body = typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body;

      const { id, status } = body || {};

      const allowedStatuses = [
        "جديد",
        "تم التواصل",
        "قيد التنفيذ",
        "مكتمل"
      ];

      if (!id || !allowedStatuses.includes(status)) {
        return res.status(400).json({ error: "Invalid data" });
      }

      const updated = await sql`
        UPDATE orders
        SET status = ${status}
        WHERE id = ${id}
        RETURNING *
      `;

      if (!updated.length) {
        return res.status(404).json({ error: "Order not found" });
      }

      return res.status(200).json({
        success: true,
        order: updated[0]
      });
    }

    // استقبال طلبات العملاء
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

      const result = await sql`
        INSERT INTO orders
        (name, contact, service, profile, details, payment, status)
        VALUES (
          ${name},
          ${contact},
          ${service},
          ${profile || ""},
          ${details || ""},
          ${payment || ""},
          'جديد'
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
