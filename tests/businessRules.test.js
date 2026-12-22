// Unit test aturan bisnis BimbelTrack (WIB datetime, bentrok jadwal, program, dan evaluasi).
const assert = require("node:assert/strict");
const test = require("node:test");

const {
    getNowWibParts,
    isValidDateString,
    normalizeTimeString,
    isFutureWib,
    hasPassedWib
} = require("../utils/dateTime");

const {
    validateScheduleTimePayload,
    isScheduleActiveForConflict,
    hasTimeOverlap,
    formatJadwalResponse
} = require("../services/jadwalHelpers");

const { validateProgramPayload } = require("../services/programService");
const { validateEvaluasiPayload } = require("../services/evaluasiService");

test("WIB datetime utilities menghitung waktu Asia/Jakarta secara konsisten", () => {
    // 2027-01-15T08:00:00Z = 2027-01-15 15:00:00 WIB
    const fixedUtc = new Date("2027-01-15T08:00:00Z");
    const wib = getNowWibParts(fixedUtc);

    assert.equal(wib.date, "2027-01-15");
    assert.equal(wib.time, "15:00:00");
    assert.equal(isFutureWib("2027-01-15", "16:00", fixedUtc), true);
    assert.equal(isFutureWib("2027-01-15", "15:00", fixedUtc), false);
    assert.equal(hasPassedWib("2027-01-15", "15:00", fixedUtc), true);
    assert.equal(isValidDateString("2027-02-29"), false);
    assert.equal(isValidDateString("2028-02-29"), true);
    assert.equal(normalizeTimeString("09:30"), "09:30:00");
    assert.equal(normalizeTimeString("25:00"), null);
});

test("Validasi jadwal menolak waktu lampau, jam terbalik, dan metode tidak valid", () => {
    const fixedUtc = new Date("2027-01-15T08:00:00Z"); // 15:00 WIB

    const valid = validateScheduleTimePayload(
        { tanggal: "2027-01-15", jam_mulai: "16:00", jam_selesai: "17:30", metode_belajar: "Online" },
        fixedUtc
    );
    assert.equal(valid.jam_mulai, "16:00:00");
    assert.equal(valid.jam_selesai, "17:30:00");

    assert.throws(() => validateScheduleTimePayload(
        { tanggal: "2027-01-15", jam_mulai: "14:00", jam_selesai: "15:30", metode_belajar: "Online" },
        fixedUtc
    ), /masa depan/i);

    assert.throws(() => validateScheduleTimePayload(
        { tanggal: "2027-01-15", jam_mulai: "18:00", jam_selesai: "17:00", metode_belajar: "Online" },
        fixedUtc
    ), /lebih akhir/i);

    assert.throws(() => validateScheduleTimePayload(
        { tanggal: "2027-01-15", jam_mulai: "16:00", jam_selesai: "17:00", metode_belajar: "Hybrid" },
        fixedUtc
    ), /Tatap Muka/i);
});

test("Aturan jadwal aktif bentrok & is_kedaluwarsa sesuai REQ-15 dan REQ-16", () => {
    const fixedUtc = new Date("2027-01-15T08:00:00Z"); // 15:00 WIB

    // Menunggu belum lewat jam mulai -> aktif, tidak kedaluwarsa
    const menungguAktif = { tanggal: "2027-01-15", jam_mulai: "16:00:00", jam_selesai: "17:00:00", status_sesi: "Menunggu" };
    assert.equal(isScheduleActiveForConflict(menungguAktif, fixedUtc), true);
    assert.equal(formatJadwalResponse(menungguAktif, fixedUtc).is_kedaluwarsa, false);

    // Menunggu sudah lewat jam mulai -> tidak aktif, ditandai kedaluwarsa
    const menungguLewat = { tanggal: "2027-01-15", jam_mulai: "14:00:00", jam_selesai: "16:00:00", status_sesi: "Menunggu" };
    assert.equal(isScheduleActiveForConflict(menungguLewat, fixedUtc), false);
    assert.equal(formatJadwalResponse(menungguLewat, fixedUtc).is_kedaluwarsa, true);

    // Terjadwal sedang berlangsung (belum lewat jam selesai) -> masih aktif
    const terjadwalBerlangsung = { tanggal: "2027-01-15", jam_mulai: "14:00:00", jam_selesai: "16:00:00", status_sesi: "Terjadwal" };
    assert.equal(isScheduleActiveForConflict(terjadwalBerlangsung, fixedUtc), true);

    // Terjadwal sudah lewat jam selesai -> tidak aktif untuk bentrok
    const terjadwalLewat = { tanggal: "2027-01-15", jam_mulai: "12:00:00", jam_selesai: "14:00:00", status_sesi: "Terjadwal" };
    assert.equal(isScheduleActiveForConflict(terjadwalLewat, fixedUtc), false);

    // Overlap: back-to-back tidak bentrok, beririsan bentrok
    assert.equal(hasTimeOverlap("14:00", "15:00", "15:00", "16:00"), false);
    assert.equal(hasTimeOverlap("14:00", "15:30", "15:00", "16:00"), true);
});

test("Validasi payload program bimbel menegakkan jumlah_sesi > 0 dan biaya >= 0", () => {
    const ok = validateProgramPayload({
        nama_program: "Privat Fisika",
        kategori_mapel: "Fisika",
        jenjang_pendidikan: "SMA",
        jumlah_sesi: 4,
        biaya: 0
    });
    assert.equal(ok.jumlah_sesi, 4);
    assert.equal(ok.biaya, 0);

    assert.throws(() => validateProgramPayload({
        nama_program: "Privat Fisika",
        kategori_mapel: "Fisika",
        jenjang_pendidikan: "SMA",
        jumlah_sesi: 0,
        biaya: 100000
    }), /jumlah sesi/i);

    assert.throws(() => validateProgramPayload({
        nama_program: "Privat Fisika",
        kategori_mapel: "Fisika",
        jenjang_pendidikan: "SMA",
        jumlah_sesi: 4,
        biaya: -5000
    }), /biaya/i);
});

test("Validasi evaluasi menegakkan REQ-19 (Hadir 0-100, Izin/Alpa wajib null)", () => {
    const hadir = validateEvaluasiPayload({
        status_kehadiran: "Hadir",
        nilai_latihan: 85,
        catatan_evaluasi: "Bagus"
    });
    assert.equal(hadir.nilai_latihan, 85);

    const izin = validateEvaluasiPayload({
        status_kehadiran: "Izin",
        nilai_latihan: null,
        catatan_evaluasi: "Sakit"
    });
    assert.equal(izin.nilai_latihan, null);

    assert.throws(() => validateEvaluasiPayload({
        status_kehadiran: "Hadir",
        nilai_latihan: null
    }), /wajib diisi/i);

    assert.throws(() => validateEvaluasiPayload({
        status_kehadiran: "Hadir",
        nilai_latihan: 105
    }), /0 sampai 100/i);

    assert.throws(() => validateEvaluasiPayload({
        status_kehadiran: "Alpa",
        nilai_latihan: 70
    }), /wajib bernilai null/i);
});
