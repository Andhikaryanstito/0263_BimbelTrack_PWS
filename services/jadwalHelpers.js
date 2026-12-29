const AppError = require("../utils/appError");
const {
    isValidDateString,
    normalizeTimeString,
    isFutureWib,
    hasPassedWib
} = require("../utils/dateTime");

const VALID_METODE = ["Tatap Muka", "Online"];
const VALID_CONFIRM_STATUS = ["Terjadwal", "Ditolak"];

// Validasi tanggal, jam_mulai, jam_selesai > jam_mulai, metode_belajar, dan waktu wajib di masa depan (WIB)
function validateScheduleTimePayload(payload, now = new Date()) {
    const tanggal = typeof payload.tanggal === "string" ? payload.tanggal.trim() : "";
    const jamMulai = normalizeTimeString(payload.jam_mulai);
    const jamSelesai = normalizeTimeString(payload.jam_selesai);
    const metodeBelajar = typeof payload.metode_belajar === "string" ? payload.metode_belajar.trim() : "";

    if (!tanggal || !payload.jam_mulai || !payload.jam_selesai || !metodeBelajar) {
        throw new AppError(400, "Tanggal, jam mulai, jam selesai, dan metode belajar wajib diisi.");
    }

    if (!isValidDateString(tanggal)) {
        throw new AppError(400, "Format tanggal tidak valid. Gunakan format YYYY-MM-DD.");
    }

    if (!jamMulai || !jamSelesai) {
        throw new AppError(400, "Format jam tidak valid. Gunakan format HH:mm atau HH:mm:ss.");
    }

    if (jamSelesai <= jamMulai) {
        throw new AppError(400, "Jam selesai harus lebih akhir dari jam mulai pada tanggal yang sama.");
    }

    if (!VALID_METODE.includes(metodeBelajar)) {
        throw new AppError(400, "Metode belajar harus bernilai 'Tatap Muka' atau 'Online'.");
    }

    if (!isFutureWib(tanggal, jamMulai, now)) {
        throw new AppError(400, "Tanggal dan jam mulai sesi harus berada di masa depan (WIB).");
    }

    return {
        tanggal,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        metode_belajar: metodeBelajar
    };
}

// Cek apakah jadwal masih dihitung aktif untuk aturan bentrok (Menunggu belum mulai / Terjadwal belum selesai)
function isScheduleActiveForConflict(schedule, now = new Date()) {
    if (schedule.status_sesi === "Menunggu") {
        return isFutureWib(schedule.tanggal, schedule.jam_mulai, now);
    }

    if (schedule.status_sesi === "Terjadwal") {
        return isFutureWib(schedule.tanggal, schedule.jam_selesai, now);
    }

    return false;
}

// Cek irisan waktu antara dua sesi di hari yang sama (back-to-back seperti 15:00-16:00 dan 16:00-17:00 tidak bentrok)
function hasTimeOverlap(startA, endA, startB, endB) {
    const aStart = normalizeTimeString(startA);
    const aEnd = normalizeTimeString(endA);
    const bStart = normalizeTimeString(startB);
    const bEnd = normalizeTimeString(endB);

    if (!aStart || !aEnd || !bStart || !bEnd) {
        return false;
    }

    return aStart < bEnd && aEnd > bStart;
}

// Menambahkan flag is_kedaluwarsa pada respons jika pengajuan Menunggu sudah melewati waktu mulai (WIB)
function formatJadwalResponse(jadwal, now = new Date()) {
    const plain = typeof jadwal.toJSON === "function" ? jadwal.toJSON() : { ...jadwal };
    const isKedaluwarsa = plain.status_sesi === "Menunggu" &&
        hasPassedWib(plain.tanggal, plain.jam_mulai, now);

    return {
        ...plain,
        is_kedaluwarsa: isKedaluwarsa
    };
}

module.exports = {
    VALID_METODE,
    VALID_CONFIRM_STATUS,
    validateScheduleTimePayload,
    isScheduleActiveForConflict,
    hasTimeOverlap,
    formatJadwalResponse
};
