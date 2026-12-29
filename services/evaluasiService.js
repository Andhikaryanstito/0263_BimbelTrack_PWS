const db = require("../models");
const AppError = require("../utils/appError");
const { getNowWibParts, hasPassedWib, isPositiveInt } = require("../utils/dateTime");

const VALID_KEHADIRAN = ["Hadir", "Izin", "Alpa"];

const EVALUASI_INCLUDE = [
    {
        model: db.JadwalSesi,
        as: "jadwal_sesi",
        include: [
            {
                model: db.ProgramBimbel,
                as: "program",
                include: [
                    {
                        model: db.ProfilTentor,
                        as: "tentor",
                        include: [
                            {
                                model: db.User,
                                as: "user",
                                attributes: ["id", "nama_lengkap", "email"]
                            }
                        ]
                    }
                ]
            },
            {
                model: db.User,
                as: "siswa",
                attributes: ["id", "nama_lengkap", "email"]
            }
        ]
    }
];

// Validasi REQ-19: Hadir wajib nilai bulat 0-100; Izin/Alpa wajib nilai_latihan bernilai null
function validateEvaluasiPayload(payload) {
    const statusKehadiran = typeof payload.status_kehadiran === "string"
        ? payload.status_kehadiran.trim()
        : "";

    if (!VALID_KEHADIRAN.includes(statusKehadiran)) {
        throw new AppError(400, "Status kehadiran wajib bernilai 'Hadir', 'Izin', atau 'Alpa'.");
    }

    const rawNilai = payload.nilai_latihan;
    const isEmptyNilai = rawNilai === undefined || rawNilai === null || rawNilai === "";
    let nilaiLatihan = null;

    if (statusKehadiran === "Hadir") {
        if (isEmptyNilai) {
            throw new AppError(400, "Nilai latihan wajib diisi (bilangan bulat 0-100) apabila siswa berstatus Hadir.");
        }
        const parsed = Number(rawNilai);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
            throw new AppError(400, "Nilai latihan harus berupa bilangan bulat antara 0 sampai 100.");
        }
        nilaiLatihan = parsed;
    } else if (!isEmptyNilai) {
        throw new AppError(400, "Nilai latihan wajib bernilai null (kosong) apabila status kehadiran Izin atau Alpa.");
    }

    const catatanEvaluasi = payload.catatan_evaluasi === undefined || payload.catatan_evaluasi === null
        ? null
        : String(payload.catatan_evaluasi).trim() || null;

    return {
        status_kehadiran: statusKehadiran,
        nilai_latihan: nilaiLatihan,
        catatan_evaluasi: catatanEvaluasi
    };
}

async function getEvaluasiDetailById(evaluasiId) {
    return db.CatatanEvaluasi.findByPk(evaluasiId, {
        include: EVALUASI_INCLUDE
    });
}

async function listEvaluasi(user, query) {
    const keyword = typeof query === "string" ? query.trim().toLowerCase() : "";

    let list = [];
    if (user.role === "siswa") {
        list = await db.CatatanEvaluasi.findAll({
            include: [
                {
                    model: db.JadwalSesi,
                    as: "jadwal_sesi",
                    required: true,
                    where: { siswa_id: user.id },
                    include: EVALUASI_INCLUDE[0].include
                }
            ],
            order: [["tanggal_evaluasi", "DESC"], ["id", "DESC"]]
        });
    } else {
        const profilTentor = await db.ProfilTentor.findOne({
            where: { user_id: user.id }
        });

        if (!profilTentor) {
            return [];
        }

        list = await db.CatatanEvaluasi.findAll({
            include: [
                {
                    model: db.JadwalSesi,
                    as: "jadwal_sesi",
                    required: true,
                    include: [
                        {
                            model: db.ProgramBimbel,
                            as: "program",
                            required: true,
                            where: { tentor_id: profilTentor.id },
                            include: [
                                {
                                    model: db.ProfilTentor,
                                    as: "tentor",
                                    include: [
                                        {
                                            model: db.User,
                                            as: "user",
                                            attributes: ["id", "nama_lengkap", "email"]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            model: db.User,
                            as: "siswa",
                            attributes: ["id", "nama_lengkap", "email"]
                        }
                    ]
                }
            ],
            order: [["tanggal_evaluasi", "DESC"], ["id", "DESC"]]
        });
    }

    if (!keyword) {
        return list;
    }

    return list.filter((item) => {
        const catatan = (item.catatan_evaluasi || "").toLowerCase();
        const kehadiran = (item.status_kehadiran || "").toLowerCase();
        const namaProgram = (item.jadwal_sesi?.program?.nama_program || "").toLowerCase();
        const mapel = (item.jadwal_sesi?.program?.kategori_mapel || "").toLowerCase();
        const namaSiswa = (item.jadwal_sesi?.siswa?.nama_lengkap || "").toLowerCase();
        const namaTentor = (item.jadwal_sesi?.program?.tentor?.user?.nama_lengkap || "").toLowerCase();

        return (
            catatan.includes(keyword) ||
            kehadiran.includes(keyword) ||
            namaProgram.includes(keyword) ||
            mapel.includes(keyword) ||
            namaSiswa.includes(keyword) ||
            namaTentor.includes(keyword)
        );
    });
}

// Catat evaluasi pertama kali (khusus Tentor pengampu) dalam 1 transaksi: simpan evaluasi + ubah status sesi menjadi 'Selesai'
async function createEvaluasi(tentorUserId, payload) {
    if (!isPositiveInt(payload.jadwal_sesi_id)) {
        throw new AppError(400, "ID jadwal sesi wajib diisi dan harus berupa angka valid.");
    }

    const validated = validateEvaluasiPayload(payload);
    const now = new Date();
    const { date: todayWib } = getNowWibParts(now);

    const createdId = await db.sequelize.transaction(async (transaction) => {
        const profilTentor = await db.ProfilTentor.findOne({
            where: { user_id: tentorUserId },
            transaction
        });

        if (!profilTentor) {
            throw new AppError(403, "Profil tentor tidak ditemukan untuk akun ini.");
        }

        const jadwal = await db.JadwalSesi.findByPk(Number(payload.jadwal_sesi_id), {
            lock: transaction.LOCK.UPDATE,
            transaction
        });

        if (!jadwal) {
            throw new AppError(404, "Jadwal sesi tidak ditemukan.");
        }

        const program = await db.ProgramBimbel.findByPk(jadwal.program_id, {
            attributes: ["id", "tentor_id"],
            transaction
        });

        if (!program || program.tentor_id !== profilTentor.id) {
            throw new AppError(403, "Anda tidak memiliki izin untuk mencatat evaluasi pada sesi tentor lain.");
        }

        if (jadwal.status_sesi !== "Terjadwal") {
            throw new AppError(
                400,
                `Evaluasi pertama kali hanya dapat dicatat pada sesi berstatus 'Terjadwal'. Status saat ini: '${jadwal.status_sesi}'.`
            );
        }

        if (!hasPassedWib(jadwal.tanggal, jadwal.jam_selesai, now)) {
            throw new AppError(
                400,
                "Waktu sesi belum berakhir. Presensi dan evaluasi hanya dapat dicatat setelah jam selesai terlewati."
            );
        }

        const existingEvaluasi = await db.CatatanEvaluasi.findOne({
            where: { jadwal_sesi_id: jadwal.id },
            transaction
        });

        if (existingEvaluasi) {
            throw new AppError(409, "Catatan evaluasi untuk jadwal sesi ini sudah pernah dicatat.");
        }

        const created = await db.CatatanEvaluasi.create(
            {
                jadwal_sesi_id: jadwal.id,
                status_kehadiran: validated.status_kehadiran,
                nilai_latihan: validated.nilai_latihan,
                catatan_evaluasi: validated.catatan_evaluasi,
                tanggal_evaluasi: todayWib
            },
            { transaction }
        );

        await jadwal.update({ status_sesi: "Selesai" }, { transaction });

        return created.id;
    });

    return getEvaluasiDetailById(createdId);
}

// Perbarui presensi/nilai/catatan evaluasi pada sesi berstatus 'Selesai' tanpa mengubah status sesi
async function updateEvaluasi(tentorUserId, evaluasiId, payload) {
    if (!isPositiveInt(evaluasiId)) {
        throw new AppError(400, "ID catatan evaluasi tidak valid.");
    }

    const validated = validateEvaluasiPayload(payload);

    await db.sequelize.transaction(async (transaction) => {
        const profilTentor = await db.ProfilTentor.findOne({
            where: { user_id: tentorUserId },
            transaction
        });

        if (!profilTentor) {
            throw new AppError(403, "Profil tentor tidak ditemukan untuk akun ini.");
        }

        const evaluasi = await db.CatatanEvaluasi.findByPk(Number(evaluasiId), {
            include: [
                {
                    model: db.JadwalSesi,
                    as: "jadwal_sesi",
                    include: [
                        {
                            model: db.ProgramBimbel,
                            as: "program",
                            attributes: ["id", "tentor_id"]
                        }
                    ]
                }
            ],
            transaction
        });

        if (!evaluasi || !evaluasi.jadwal_sesi || !evaluasi.jadwal_sesi.program) {
            throw new AppError(404, "Catatan evaluasi tidak ditemukan.");
        }

        if (evaluasi.jadwal_sesi.program.tentor_id !== profilTentor.id) {
            throw new AppError(403, "Anda tidak memiliki izin untuk mengubah catatan evaluasi milik tentor lain.");
        }

        if (evaluasi.jadwal_sesi.status_sesi !== "Selesai") {
            throw new AppError(400, "Pembaruan evaluasi hanya diizinkan pada sesi yang telah berstatus 'Selesai'.");
        }

        await evaluasi.update(
            {
                status_kehadiran: validated.status_kehadiran,
                nilai_latihan: validated.nilai_latihan,
                catatan_evaluasi: validated.catatan_evaluasi
            },
            { transaction }
        );
    });

    return getEvaluasiDetailById(Number(evaluasiId));
}

module.exports = {
    VALID_KEHADIRAN,
    validateEvaluasiPayload,
    listEvaluasi,
    createEvaluasi,
    updateEvaluasi
};
