const { Op } = require("sequelize");
const db = require("../models");
const AppError = require("../utils/appError");
const { isFutureWib, isPositiveInt } = require("../utils/dateTime");
const {
    VALID_CONFIRM_STATUS,
    validateScheduleTimePayload,
    isScheduleActiveForConflict,
    hasTimeOverlap,
    formatJadwalResponse
} = require("./jadwalHelpers");

const JADWAL_INCLUDE = [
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
    },
    {
        model: db.CatatanEvaluasi,
        as: "evaluasi"
    }
];

// Mengunci baris users (Siswa & Tentor) berurutan berdasarkan ID dengan FOR UPDATE untuk mencegah deadlock & race condition
async function lockUsersInOrder(userIds, transaction) {
    const uniqueSortedIds = [...new Set(userIds.map(Number))].sort((a, b) => a - b);
    await db.User.findAll({
        where: { id: { [Op.in]: uniqueSortedIds } },
        order: [["id", "ASC"]],
        lock: transaction.LOCK.UPDATE,
        transaction
    });
}

// Memastikan slot waktu tidak bentrok dengan jadwal aktif milik Siswa maupun Tentor pengampu
async function assertNoActiveConflict({
    siswaId,
    tentorProfilId,
    tanggal,
    jamMulai,
    jamSelesai,
    excludeJadwalId = null,
    transaction,
    now = new Date()
}) {
    const whereClause = {
        tanggal,
        status_sesi: { [Op.in]: ["Menunggu", "Terjadwal"] }
    };

    if (excludeJadwalId) {
        whereClause.id = { [Op.ne]: excludeJadwalId };
    }

    const candidates = await db.JadwalSesi.findAll({
        where: whereClause,
        include: [
            {
                model: db.ProgramBimbel,
                as: "program",
                attributes: ["id", "tentor_id"]
            }
        ],
        transaction
    });

    for (const existing of candidates) {
        if (!isScheduleActiveForConflict(existing, now)) {
            continue;
        }

        if (!hasTimeOverlap(existing.jam_mulai, existing.jam_selesai, jamMulai, jamSelesai)) {
            continue;
        }

        const isSameSiswa = existing.siswa_id === siswaId;
        const isSameTentor = existing.program && existing.program.tentor_id === tentorProfilId;

        if (isSameSiswa) {
            throw new AppError(
                409,
                "Jadwal bentrok dengan sesi aktif lain yang sudah Anda pesan pada waktu tersebut."
            );
        }

        if (isSameTentor) {
            throw new AppError(
                409,
                "Jadwal bentrok dengan sesi aktif lain milik tentor pengampu pada waktu tersebut."
            );
        }
    }
}

async function getJadwalDetailById(jadwalId, transaction = undefined) {
    const jadwal = await db.JadwalSesi.findByPk(jadwalId, {
        include: JADWAL_INCLUDE,
        transaction
    });

    return jadwal ? formatJadwalResponse(jadwal) : null;
}

async function listJadwal(user, query) {
    const keyword = typeof query === "string" ? query.trim() : "";

    if (user.role === "siswa") {
        const jadwalList = await db.JadwalSesi.findAll({
            where: { siswa_id: user.id },
            include: JADWAL_INCLUDE,
            order: [["tanggal", "DESC"], ["jam_mulai", "DESC"], ["id", "DESC"]]
        });

        const formatted = jadwalList.map((item) => formatJadwalResponse(item));
        if (!keyword) {
            return formatted;
        }

        const lower = keyword.toLowerCase();
        return formatted.filter((item) => {
            const programName = item.program?.nama_program?.toLowerCase() || "";
            const mapel = item.program?.kategori_mapel?.toLowerCase() || "";
            const tentorName = item.program?.tentor?.user?.nama_lengkap?.toLowerCase() || "";
            return programName.includes(lower) || mapel.includes(lower) || tentorName.includes(lower);
        });
    }

    const profilTentor = await db.ProfilTentor.findOne({
        where: { user_id: user.id }
    });

    if (!profilTentor) {
        return [];
    }

    const jadwalList = await db.JadwalSesi.findAll({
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
                required: true,
                attributes: ["id", "nama_lengkap", "email"],
                where: keyword
                    ? { nama_lengkap: { [Op.iLike]: `%${keyword}%` } }
                    : undefined
            },
            {
                model: db.CatatanEvaluasi,
                as: "evaluasi"
            }
        ],
        order: [["tanggal", "DESC"], ["jam_mulai", "DESC"], ["id", "DESC"]]
    });

    return jadwalList.map((item) => formatJadwalResponse(item));
}

// Pesan jadwal sesi baru (khusus Siswa) dalam 1 transaksi PostgreSQL + row locking anti-bentrok
async function createJadwal(siswaId, payload) {
    if (!isPositiveInt(payload.program_id)) {
        throw new AppError(400, "ID program bimbingan wajib diisi dan harus berupa angka valid.");
    }

    const now = new Date();
    const validatedTime = validateScheduleTimePayload(payload, now);

    const createdId = await db.sequelize.transaction(async (transaction) => {
        const program = await db.ProgramBimbel.findByPk(Number(payload.program_id), {
            include: [
                {
                    model: db.ProfilTentor,
                    as: "tentor",
                    attributes: ["id", "user_id"]
                }
            ],
            transaction
        });

        if (!program || !program.tentor) {
            throw new AppError(404, "Program bimbingan tidak ditemukan.");
        }

        await lockUsersInOrder([siswaId, program.tentor.user_id], transaction);

        await assertNoActiveConflict({
            siswaId,
            tentorProfilId: program.tentor.id,
            tanggal: validatedTime.tanggal,
            jamMulai: validatedTime.jam_mulai,
            jamSelesai: validatedTime.jam_selesai,
            transaction,
            now
        });

        const created = await db.JadwalSesi.create(
            {
                program_id: program.id,
                siswa_id: siswaId,
                tanggal: validatedTime.tanggal,
                jam_mulai: validatedTime.jam_mulai,
                jam_selesai: validatedTime.jam_selesai,
                metode_belajar: validatedTime.metode_belajar,
                status_sesi: "Menunggu"
            },
            { transaction }
        );

        return created.id;
    });

    return getJadwalDetailById(createdId);
}

// Reschedule jadwal (khusus Siswa pemilik, status Menunggu/Terjadwal sebelum jam mulai); status kembali ke 'Menunggu'
async function rescheduleJadwal(siswaId, jadwalId, payload) {
    if (!isPositiveInt(jadwalId)) {
        throw new AppError(400, "ID jadwal tidak valid.");
    }

    const now = new Date();
    const validatedTime = validateScheduleTimePayload(payload, now);

    await db.sequelize.transaction(async (transaction) => {
        const jadwal = await db.JadwalSesi.findByPk(Number(jadwalId), {
            include: [
                {
                    model: db.ProgramBimbel,
                    as: "program",
                    include: [
                        {
                            model: db.ProfilTentor,
                            as: "tentor",
                            attributes: ["id", "user_id"]
                        }
                    ]
                }
            ],
            transaction
        });

        if (!jadwal || !jadwal.program || !jadwal.program.tentor) {
            throw new AppError(404, "Jadwal sesi tidak ditemukan.");
        }

        if (jadwal.siswa_id !== siswaId) {
            throw new AppError(403, "Anda tidak memiliki izin untuk mengubah jadwal milik siswa lain.");
        }

        if (!["Menunggu", "Terjadwal"].includes(jadwal.status_sesi)) {
            throw new AppError(
                400,
                `Jadwal berstatus '${jadwal.status_sesi}' tidak dapat diubah.`
            );
        }

        if (!isFutureWib(jadwal.tanggal, jadwal.jam_mulai, now)) {
            throw new AppError(
                400,
                "Jadwal tidak dapat diubah karena waktu mulai sesi telah terlewati."
            );
        }

        await lockUsersInOrder([siswaId, jadwal.program.tentor.user_id], transaction);

        await assertNoActiveConflict({
            siswaId,
            tentorProfilId: jadwal.program.tentor.id,
            tanggal: validatedTime.tanggal,
            jamMulai: validatedTime.jam_mulai,
            jamSelesai: validatedTime.jam_selesai,
            excludeJadwalId: jadwal.id,
            transaction,
            now
        });

        await jadwal.update(
            {
                tanggal: validatedTime.tanggal,
                jam_mulai: validatedTime.jam_mulai,
                jam_selesai: validatedTime.jam_selesai,
                metode_belajar: validatedTime.metode_belajar,
                status_sesi: "Menunggu"
            },
            { transaction }
        );
    });

    return getJadwalDetailById(Number(jadwalId));
}

// Konfirmasi pengajuan jadwal (khusus Tentor pengampu): ubah status Menunggu menjadi 'Terjadwal' atau 'Ditolak'
async function confirmJadwalStatus(tentorUserId, jadwalId, payload) {
    if (!isPositiveInt(jadwalId)) {
        throw new AppError(400, "ID jadwal tidak valid.");
    }

    const nextStatus = typeof payload.status_sesi === "string" ? payload.status_sesi.trim() : "";
    if (!VALID_CONFIRM_STATUS.includes(nextStatus)) {
        throw new AppError(400, "Status konfirmasi harus bernilai 'Terjadwal' atau 'Ditolak'.");
    }

    const now = new Date();

    await db.sequelize.transaction(async (transaction) => {
        const profilTentor = await db.ProfilTentor.findOne({
            where: { user_id: tentorUserId },
            transaction
        });

        if (!profilTentor) {
            throw new AppError(403, "Profil tentor tidak ditemukan untuk akun ini.");
        }

        const jadwal = await db.JadwalSesi.findByPk(Number(jadwalId), {
            include: [
                {
                    model: db.ProgramBimbel,
                    as: "program",
                    attributes: ["id", "tentor_id"]
                }
            ],
            transaction
        });

        if (!jadwal || !jadwal.program) {
            throw new AppError(404, "Jadwal sesi tidak ditemukan.");
        }

        if (jadwal.program.tentor_id !== profilTentor.id) {
            throw new AppError(403, "Anda tidak memiliki izin untuk memproses jadwal milik tentor lain.");
        }

        if (jadwal.status_sesi !== "Menunggu") {
            throw new AppError(
                400,
                `Hanya pengajuan berstatus 'Menunggu' yang dapat diproses. Status saat ini: '${jadwal.status_sesi}'.`
            );
        }

        if (!isFutureWib(jadwal.tanggal, jadwal.jam_mulai, now)) {
            throw new AppError(
                400,
                "Pengajuan jadwal sudah kedaluwarsa karena melewati waktu mulai dan tidak dapat diproses."
            );
        }

        await lockUsersInOrder([jadwal.siswa_id, tentorUserId], transaction);

        if (nextStatus === "Terjadwal") {
            await assertNoActiveConflict({
                siswaId: jadwal.siswa_id,
                tentorProfilId: profilTentor.id,
                tanggal: jadwal.tanggal,
                jamMulai: jadwal.jam_mulai,
                jamSelesai: jadwal.jam_selesai,
                excludeJadwalId: jadwal.id,
                transaction,
                now
            });
        }

        await jadwal.update({ status_sesi: nextStatus }, { transaction });
    });

    return getJadwalDetailById(Number(jadwalId));
}

// Batalkan jadwal (soft-cancel): ubah status menjadi 'Dibatalkan' tanpa menghapus baris agar riwayat tetap terjaga
async function cancelJadwal(user, jadwalId) {
    if (!isPositiveInt(jadwalId)) {
        throw new AppError(400, "ID jadwal tidak valid.");
    }

    const now = new Date();

    await db.sequelize.transaction(async (transaction) => {
        const jadwal = await db.JadwalSesi.findByPk(Number(jadwalId), {
            include: [
                {
                    model: db.ProgramBimbel,
                    as: "program",
                    include: [
                        {
                            model: db.ProfilTentor,
                            as: "tentor",
                            attributes: ["id", "user_id"]
                        }
                    ]
                }
            ],
            transaction
        });

        if (!jadwal || !jadwal.program || !jadwal.program.tentor) {
            throw new AppError(404, "Jadwal sesi tidak ditemukan.");
        }

        if (user.role === "siswa") {
            if (jadwal.siswa_id !== user.id) {
                throw new AppError(403, "Anda tidak memiliki izin untuk membatalkan jadwal milik siswa lain.");
            }
            if (!["Menunggu", "Terjadwal"].includes(jadwal.status_sesi)) {
                throw new AppError(
                    400,
                    `Jadwal berstatus '${jadwal.status_sesi}' tidak dapat dibatalkan.`
                );
            }
        } else if (user.role === "tentor") {
            const profilTentor = await db.ProfilTentor.findOne({
                where: { user_id: user.id },
                transaction
            });
            if (!profilTentor || jadwal.program.tentor_id !== profilTentor.id) {
                throw new AppError(403, "Anda tidak memiliki izin untuk membatalkan jadwal milik tentor lain.");
            }
            if (jadwal.status_sesi !== "Terjadwal") {
                throw new AppError(
                    400,
                    "Tentor hanya dapat membatalkan sesi yang berstatus 'Terjadwal'."
                );
            }
        }

        if (!isFutureWib(jadwal.tanggal, jadwal.jam_mulai, now)) {
            throw new AppError(
                400,
                "Jadwal tidak dapat dibatalkan karena waktu mulai sesi telah terlewati."
            );
        }

        await jadwal.update({ status_sesi: "Dibatalkan" }, { transaction });
    });

    return getJadwalDetailById(Number(jadwalId));
}

module.exports = {
    listJadwal,
    createJadwal,
    rescheduleJadwal,
    confirmJadwalStatus,
    cancelJadwal
};
