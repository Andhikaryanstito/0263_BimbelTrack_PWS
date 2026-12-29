const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../models");
const AppError = require("../utils/appError");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ["siswa", "tentor"];

function getRefreshSecret() {
    return process.env.JWT_REFRESH_SECRET || `${process.env.JWT_SECRET}_refresh`;
}

// Hash SHA-256 untuk menyimpan refresh_token dengan aman di database (tidak plain text)
function hashToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

function safeHashEqual(hashA, hashB) {
    if (!hashA || !hashB || hashA.length !== hashB.length) {
        return false;
    }
    return crypto.timingSafeEqual(Buffer.from(hashA, "utf8"), Buffer.from(hashB, "utf8"));
}

// Membuat Access Token JWT berumur singkat (default 15 menit)
function signAccessToken(user) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: user.role,
            nama_lengkap: user.nama_lengkap,
            type: "access"
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES || "15m"
        }
    );
}

// Membuat Refresh Token JWT berumur panjang (default 7 hari)
function signRefreshToken(user) {
    return jwt.sign(
        {
            id: user.id,
            role: user.role,
            type: "refresh"
        },
        getRefreshSecret(),
        {
            expiresIn: process.env.JWT_REFRESH_EXPIRES || "7d"
        }
    );
}

// Menghapus field sensitif (password_hash & refresh_token) sebelum dikirim ke client
function sanitizeUser(user) {
    return {
        id: user.id,
        nama_lengkap: user.nama_lengkap,
        email: user.email,
        role: user.role,
        created_at: user.created_at
    };
}

// Registrasi akun baru: validasi input, cek duplikasi email, hash password (bcrypt), simpan ke tabel users
async function register({ nama_lengkap, email, password, role }) {
    const nama = typeof nama_lengkap === "string" ? nama_lengkap.trim() : "";
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const normalizedRole = typeof role === "string" ? role.trim().toLowerCase() : "";

    if (!nama || !normalizedEmail || !password || !normalizedRole) {
        throw new AppError(400, "Nama lengkap, email, kata sandi, dan peran wajib diisi.");
    }

    if (nama.length > 100) {
        throw new AppError(400, "Nama lengkap maksimal 100 karakter.");
    }

    if (!EMAIL_REGEX.test(normalizedEmail) || normalizedEmail.length > 100) {
        throw new AppError(400, "Format email tidak valid.");
    }

    if (typeof password !== "string" || password.length < 6) {
        throw new AppError(400, "Kata sandi minimal 6 karakter.");
    }

    if (!VALID_ROLES.includes(normalizedRole)) {
        throw new AppError(400, "Peran harus bernilai 'siswa' atau 'tentor'.");
    }

    const existingUser = await db.User.findOne({
        where: { email: normalizedEmail }
    });

    if (existingUser) {
        throw new AppError(409, "Email sudah terdaftar.");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await db.User.create({
        nama_lengkap: nama,
        email: normalizedEmail,
        password_hash: passwordHash,
        role: normalizedRole
    });

    return sanitizeUser(user);
}

// Login: verifikasi password bcrypt, terbitkan access & refresh token, simpan hash refresh token di DB
async function login({ email, password }) {
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!normalizedEmail || !password) {
        throw new AppError(400, "Email dan kata sandi wajib diisi.");
    }

    const user = await db.User.findOne({
        where: { email: normalizedEmail }
    });

    if (!user) {
        throw new AppError(401, "Email atau kata sandi salah.");
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
        throw new AppError(401, "Email atau kata sandi salah.");
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    await user.update({
        refresh_token: hashToken(refreshToken)
    });

    return {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: sanitizeUser(user)
    };
}

// Refresh token: validasi JWT refresh & cocokkan hash di DB sebelum menerbitkan access token baru
async function refresh({ refresh_token }) {
    if (!refresh_token || typeof refresh_token !== "string") {
        throw new AppError(400, "Refresh token wajib diisi.");
    }

    let decoded;
    try {
        decoded = jwt.verify(refresh_token, getRefreshSecret());
    } catch (err) {
        throw new AppError(401, "Refresh token tidak valid atau telah kedaluwarsa.");
    }

    if (decoded.type !== "refresh") {
        throw new AppError(401, "Token yang dikirim bukan refresh token.");
    }

    const user = await db.User.findByPk(decoded.id);
    if (!user || !user.refresh_token) {
        throw new AppError(401, "Sesi telah berakhir. Silakan login kembali.");
    }

    const incomingHash = hashToken(refresh_token);
    if (!safeHashEqual(user.refresh_token, incomingHash)) {
        throw new AppError(401, "Refresh token tidak cocok. Silakan login kembali.");
    }

    const accessToken = signAccessToken(user);

    return {
        access_token: accessToken
    };
}

// Logout: mengosongkan kolom refresh_token di DB agar sesi tidak bisa diperpanjang lagi
async function logout(userId) {
    const user = await db.User.findByPk(userId);
    if (!user) {
        throw new AppError(404, "Pengguna tidak ditemukan.");
    }

    await user.update({ refresh_token: null });
}

module.exports = {
    register,
    login,
    refresh,
    logout,
    hashToken,
    sanitizeUser
};
