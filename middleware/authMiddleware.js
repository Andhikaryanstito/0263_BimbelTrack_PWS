const jwt = require("jsonwebtoken");
const { sendError } = require("../utils/response");

function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return sendError(res, 401, "Authorization token tidak ditemukan.");
        }

        const parts = authHeader.split(" ");
        if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
            return sendError(res, 401, "Format token tidak valid. Gunakan format: Bearer <token>.");
        }

        const token = parts[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.type && decoded.type !== "access") {
            return sendError(res, 401, "Token tidak valid untuk akses endpoint.");
        }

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
