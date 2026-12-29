const db = require("../models");
const { ensurePostgresConstraints } = require("./dbConstraints");

// Menghubungkan Sequelize ke PostgreSQL, menyinkronkan 5 tabel, dan memasang constraint CHECK
async function connectDatabase() {
    try {
        await db.sequelize.authenticate();
        console.log("Database connected successfully");

        await db.sequelize.sync({ alter: true });
        await ensurePostgresConstraints(db.sequelize);
        console.log("Database synchronized");
    } catch (err) {
        console.error("Database connection failed:", err.message);
        throw err;
    }
}

module.exports = connectDatabase;
