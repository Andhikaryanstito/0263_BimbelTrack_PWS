const AppError = require("../utils/appError");
const { sendError } = require("../utils/response");

// Middleware untuk menangani URL endpoint yang tidak terdaftar (HTTP 404)
function notFoundHandler(req, res) {
    return sendError(res, 404, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`);
}

// Middleware global error handler: mengubah error aplikasi maupun error PostgreSQL/Sequelize menjadi JSON rapi
function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof AppError) {
        return sendError(res, err.statusCode, err.message, err.errors);
    }

    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return sendError(res, 400, "Format JSON pada body request tidak valid.");
    }

    if (err.name === "SequelizeUniqueConstraintError") {
        const field = err.errors && err.errors[0] ? err.errors[0].path : "data";
        return sendError(res, 409, `Nilai ${field} sudah digunakan.`);
    }

    if (err.name === "SequelizeForeignKeyConstraintError") {
        return sendError(res, 409, "Operasi ditolak karena data masih terhubung dengan relasi lain.");
    }

    if (err.name === "SequelizeValidationError" || err.name === "SequelizeDatabaseError") {
        if (err.original && err.original.code === "23503") {
            return sendError(res, 409, "Operasi ditolak karena data masih memiliki relasi aktif.");
        }
        if (err.original && err.original.code === "23514") {
            return sendError(res, 400, "Data tidak memenuhi aturan validasi basis data.");
        }
        if (err.name === "SequelizeValidationError") {
            const messages = err.errors.map((e) => e.message);
            return sendError(res, 400, "Validasi data gagal.", messages);
        }
    }

    console.error("Unhandled error:", err);
    return sendError(res, 500, "Terjadi kesalahan internal pada server.");
}

module.exports = {
    notFoundHandler,
    errorHandler
};
