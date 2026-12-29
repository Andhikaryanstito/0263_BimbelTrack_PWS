const jadwalService = require("../services/jadwalService");
const { sendSuccess } = require("../utils/response");

// Controller jadwal sesi: menangani lihat/cari, pesan sesi, reschedule, konfirmasi status, dan pembatalan
async function listJadwal(req, res, next) {
    try {
        const jadwal = await jadwalService.listJadwal(req.user, req.query.q);
        const message = jadwal.length === 0
            ? (req.query.q ? "Jadwal siswa tidak ditemukan." : "Belum ada jadwal sesi.")
            : "Berhasil mengambil daftar jadwal sesi.";
        return sendSuccess(res, 200, message, jadwal);
    } catch (error) {
        return next(error);
    }
}

async function createJadwal(req, res, next) {
    try {
        const jadwal = await jadwalService.createJadwal(req.user.id, req.body || {});
        return sendSuccess(res, 201, "Pemesanan jadwal sesi berhasil diajukan dengan status Menunggu.", jadwal);
    } catch (error) {
        return next(error);
    }
}

async function rescheduleJadwal(req, res, next) {
    try {
        const jadwal = await jadwalService.rescheduleJadwal(req.user.id, req.params.id, req.body || {});
        return sendSuccess(res, 200, "Jadwal sesi berhasil diubah dan menunggu konfirmasi ulang tentor.", jadwal);
    } catch (error) {
        return next(error);
    }
}

async function confirmJadwalStatus(req, res, next) {
    try {
        const jadwal = await jadwalService.confirmJadwalStatus(req.user.id, req.params.id, req.body || {});
        const statusMsg = jadwal.status_sesi === "Terjadwal"
            ? "Pengajuan jadwal sesi berhasil disetujui."
            : "Pengajuan jadwal sesi telah ditolak.";
        return sendSuccess(res, 200, statusMsg, jadwal);
    } catch (error) {
        return next(error);
    }
}

async function cancelJadwal(req, res, next) {
    try {
        const jadwal = await jadwalService.cancelJadwal(req.user, req.params.id);
        return sendSuccess(res, 200, "Jadwal sesi berhasil dibatalkan.", jadwal);
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listJadwal,
    createJadwal,
    rescheduleJadwal,
    confirmJadwalStatus,
    cancelJadwal
};
