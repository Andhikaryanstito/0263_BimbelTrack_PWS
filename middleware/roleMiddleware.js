const { sendError } = require("../utils/response");

// Middleware otorisasi peran (RBAC): membatasi endpoint hanya untuk role yang diizinkan (siswa / tentor)
function authorizeRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return sendError(res, 401, "Autentikasi diperlukan.");
        }

        if (!allowedRoles.includes(req.user.role)) {
            return sendError(
                res,
                403,
                `Akses ditolak. Endpoint ini hanya dapat diakses oleh peran: ${allowedRoles.join(", ")}.`
            );
        }

        return next();
    };
}

module.exports = authorizeRoles;
