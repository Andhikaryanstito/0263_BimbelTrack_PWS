const authService = require("../services/authService");
const { sendSuccess } = require("../utils/response");

// Controller autentikasi: menerima HTTP request, memanggil authService, lalu mengembalikan JSON response
async function register(req, res, next) {
    try {
        const user = await authService.register(req.body || {});
        return sendSuccess(res, 201, "Registrasi akun berhasil.", user);
    } catch (error) {
        return next(error);
    }
}

async function login(req, res, next) {
    try {
        const result = await authService.login(req.body || {});
        return sendSuccess(res, 200, "Login berhasil.", result);
    } catch (error) {
        return next(error);
    }
}

async function refresh(req, res, next) {
    try {
        const result = await authService.refresh(req.body || {});
        return sendSuccess(res, 200, "Access token berhasil diperbarui.", result);
    } catch (error) {
        return next(error);
    }
}

async function logout(req, res, next) {
    try {
        await authService.logout(req.user.id);
        return sendSuccess(res, 200, "Logout berhasil. Sesi refresh token telah dinonaktifkan.");
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    register,
    login,
    refresh,
    logout
};
