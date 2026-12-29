const evaluasiService = require("../services/evaluasiService");
const { sendSuccess } = require("../utils/response");

// Controller presensi & evaluasi: menangani baca/cari, pencatatan pertama, dan pembaruan evaluasi
async function listEvaluasi(req, res, next) {
    try {
        const data = await evaluasiService.listEvaluasi(req.user, req.query.q);
        const message = data.length === 0
            ? (req.query.q ? "Evaluasi tidak ditemukan." : "Riwayat evaluasi masih kosong.")
            : "Berhasil mengambil riwayat presensi dan evaluasi.";
        return sendSuccess(res, 200, message, data);
    } catch (error) {
        return next(error);
    }
}

async function createEvaluasi(req, res, next) {
    try {
        const data = await evaluasiService.createEvaluasi(req.user.id, req.body || {});
        return sendSuccess(res, 201, "Presensi dan evaluasi belajar berhasil disimpan, status sesi menjadi Selesai.", data);
    } catch (error) {
        return next(error);
    }
}

async function updateEvaluasi(req, res, next) {
    try {
        const data = await evaluasiService.updateEvaluasi(req.user.id, req.params.id, req.body || {});
        return sendSuccess(res, 200, "Presensi dan evaluasi belajar berhasil diperbarui.", data);
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listEvaluasi,
    createEvaluasi,
    updateEvaluasi
};
