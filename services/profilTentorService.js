const db = require("../models");
const AppError = require("../utils/appError");

const SAFE_USER_ATTRIBUTES = ["id", "nama_lengkap", "email", "role"];

// Mengambil profil_tentor milik user Tentor yang sedang login
async function getMyProfile(userId) {
    const profile = await db.ProfilTentor.findOne({
        where: { user_id: userId },
        include: [
            {
                model: db.User,
                as: "user",
                attributes: SAFE_USER_ATTRIBUTES
            }
        ]
    });

    return profile;
}

// Upsert profil_tentor: buat baru jika belum ada, perbarui jika sudah ada (relasi 1:0..1 dengan users)
async function upsertMyProfile(userId, payload) {
    const gelar = typeof payload.gelar_akademik === "string" ? payload.gelar_akademik.trim() : "";
    const keahlian = typeof payload.keahlian_mapel === "string" ? payload.keahlian_mapel.trim() : "";
    const ketersediaan = typeof payload.jadwal_ketersediaan === "string" ? payload.jadwal_ketersediaan.trim() : "";
    const kontak = typeof payload.kontak_telepon === "string" ? payload.kontak_telepon.trim() : "";

    if (!gelar || !keahlian || !ketersediaan || !kontak) {
        throw new AppError(
            400,
            "Gelar akademik, keahlian mata pelajaran, jadwal ketersediaan, dan kontak telepon wajib diisi."
        );
    }

    if (gelar.length > 50) {
        throw new AppError(400, "Gelar akademik maksimal 50 karakter.");
    }
    if (keahlian.length > 100) {
        throw new AppError(400, "Keahlian mata pelajaran maksimal 100 karakter.");
    }
    if (kontak.length > 20) {
        throw new AppError(400, "Kontak telepon maksimal 20 karakter.");
    }

    const existing = await db.ProfilTentor.findOne({
        where: { user_id: userId }
    });

    let profile;
    if (existing) {
        await existing.update({
            gelar_akademik: gelar,
            keahlian_mapel: keahlian,
            jadwal_ketersediaan: ketersediaan,
            kontak_telepon: kontak
        });
        profile = existing;
    } else {
        profile = await db.ProfilTentor.create({
            user_id: userId,
            gelar_akademik: gelar,
            keahlian_mapel: keahlian,
            jadwal_ketersediaan: ketersediaan,
            kontak_telepon: kontak
        });
    }

    return getMyProfile(userId);
}

module.exports = {
    getMyProfile,
    upsertMyProfile
};
