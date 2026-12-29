const laporanService = require("../services/laporanService");
const { sendSuccess } = require("../utils/response");

// Controller laporan: mengembalikan ringkasan perkembangan belajar siswa atau rekap mengajar tentor
async function getLaporan(req, res, next) {
    try {
        const data = await laporanService.getLaporan(req.user);
        const totalData = req.user.role === "siswa"
            ? data.riwayat_belajar.length
            : data.rekap_sesi.length;

        const message = totalData === 0
            ? "Belum ada data sesi selesai untuk diekspor ke laporan PDF."
            : "Berhasil mengambil data laporan bimbingan.";

        return sendSuccess(res, 200, message, data);
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    getLaporan
};
