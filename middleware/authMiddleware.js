const jwt = require("jsonwebtoken");
const { sendError } = require("../utils/response");

// Middleware autentikasi: memverifikasi header Authorization Bearer JWT sebelum masuk ke controller
function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        // Tolak jika header Authorization tidak dikirim
        if (!authHeader) {
            return sendError(res, 401, "Authorization token tidak ditemukan.");
        }

        // Validasi format harus "Bearer <token>"
        const parts = authHeader.split(" ");
        if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
            return sendError(res, 401, "Format token tidak valid. Gunakan format: Bearer <token>.");
        }

        // Verifikasi tanda tangan dan masa aktif token (JWT_SECRET)
        const token = parts[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Pastikan token yang dipakai adalah access token (bukan refresh token)
        if (decoded.type && decoded.type !== "access") {
            return sendError(res, 401, "Token tidak valid untuk akses endpoint.");
        }

        // Simpan identitas pengguna dari token ke req.user agar bisa dipakai middleware/controller berikutnya
        req.user = {
            id: decoded.id,
            email: decoded.email,
            role: decoded.role,
            nama_lengkap: decoded.nama_lengkap
        };

        return next();
    } catch (error) {
        return sendError(res, 401, "Token tidak valid atau telah kedaluwarsa.");
    }
}

module.exports = authMiddleware;
