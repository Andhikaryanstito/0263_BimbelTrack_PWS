const profilTentorService = require("../services/profilTentorService");
const { sendSuccess } = require("../utils/response");

// Controller profil tentor: menangani GET (lihat profil) dan PUT (simpan/update profil upsert)
async function getMyProfile(req, res, next) {
    try {
        const profile = await profilTentorService.getMyProfile(req.user.id);
        if (!profile) {
            return sendSuccess(res, 200, "Profil tentor belum dilengkapi.", null);
        }
        return sendSuccess(res, 200, "Berhasil mengambil profil tentor.", profile);
    } catch (error) {
        return next(error);
    }
}

async function upsertMyProfile(req, res, next) {
    try {
        const profile = await profilTentorService.upsertMyProfile(req.user.id, req.body || {});
        return sendSuccess(res, 200, "Profil dan ketersediaan tentor berhasil disimpan.", profile);
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    getMyProfile,
    upsertMyProfile
};
