const { Op } = require("sequelize");
const db = require("../models");
const AppError = require("../utils/appError");
const { isPositiveInt } = require("../utils/dateTime");

const PROGRAM_INCLUDE = [
    {
        model: db.ProfilTentor,
        as: "tentor",
        attributes: [
            "id",
            "user_id",
            "gelar_akademik",
            "keahlian_mapel",
            "jadwal_ketersediaan",
            "kontak_telepon"
        ],
        include: [
            {
                model: db.User,
                as: "user",
                attributes: ["id", "nama_lengkap", "email"]
            }
        ]
    }
];

// Validasi data program bimbel (wajib terisi, jumlah_sesi > 0, biaya >= 0)
function validateProgramPayload(payload) {
    const namaProgram = typeof payload.nama_program === "string" ? payload.nama_program.trim() : "";
    const kategoriMapel = typeof payload.kategori_mapel === "string" ? payload.kategori_mapel.trim() : "";
    const jenjangPendidikan = typeof payload.jenjang_pendidikan === "string" ? payload.jenjang_pendidikan.trim() : "";
    const deskripsi = payload.deskripsi === undefined || payload.deskripsi === null
        ? null
        : String(payload.deskripsi).trim() || null;

    if (!namaProgram || !kategoriMapel || !jenjangPendidikan) {
        throw new AppError(400, "Nama program, kategori mata pelajaran, dan jenjang pendidikan wajib diisi.");
    }

    if (namaProgram.length > 100) {
        throw new AppError(400, "Nama program maksimal 100 karakter.");
    }
    if (kategoriMapel.length > 50) {
        throw new AppError(400, "Kategori mata pelajaran maksimal 50 karakter.");
    }
    if (jenjangPendidikan.length > 30) {
        throw new AppError(400, "Jenjang pendidikan maksimal 30 karakter.");
    }

    const jumlahSesi = Number(payload.jumlah_sesi);
    if (!Number.isInteger(jumlahSesi) || jumlahSesi <= 0) {
        throw new AppError(400, "Jumlah sesi harus berupa bilangan bulat lebih dari 0.");
    }

    const biaya = Number(payload.biaya);
    if (!Number.isFinite(biaya) || biaya < 0) {
        throw new AppError(400, "Biaya program harus berupa angka lebih dari atau sama dengan 0.");
    }

    return {
        nama_program: namaProgram,
        kategori_mapel: kategoriMapel,
        jenjang_pendidikan: jenjangPendidikan,
        deskripsi,
        jumlah_sesi: jumlahSesi,
        biaya
    };
}

// Mengambil & mencari katalog program bimbel (case-insensitive berdasarkan nama_program / kategori_mapel)
async function listPrograms(query) {
    const where = {};
    const keyword = typeof query === "string" ? query.trim() : "";

    if (keyword) {
        where[Op.or] = [
            { nama_program: { [Op.iLike]: `%${keyword}%` } },
            { kategori_mapel: { [Op.iLike]: `%${keyword}%` } }
        ];
    }

    return db.ProgramBimbel.findAll({
        where,
        include: PROGRAM_INCLUDE,
        order: [["id", "DESC"]]
    });
}

async function listMyPrograms(userId) {
    const profilTentor = await db.ProfilTentor.findOne({
        where: { user_id: userId }
    });

    if (!profilTentor) {
        return [];
    }

    return db.ProgramBimbel.findAll({
        where: { tentor_id: profilTentor.id },
        include: PROGRAM_INCLUDE,
        order: [["id", "DESC"]]
    });
}

async function getProgramById(programId) {
    if (!isPositiveInt(programId)) {
        throw new AppError(400, "ID program tidak valid.");
    }

    const program = await db.ProgramBimbel.findByPk(Number(programId), {
        include: PROGRAM_INCLUDE
    });

    if (!program) {
        throw new AppError(404, "Program bimbingan tidak ditemukan.");
    }

    return program;
}

// Tambah program baru: mewajibkan profil_tentor sudah dilengkapi; tentor_id diambil otomatis dari JWT
async function createProgram(userId, payload) {
    const data = validateProgramPayload(payload);

    const profilTentor = await db.ProfilTentor.findOne({
        where: { user_id: userId }
    });

    if (!profilTentor) {
        throw new AppError(400, "Lengkapi profil tentor terlebih dahulu sebelum menambahkan program.");
    }

    const created = await db.ProgramBimbel.create({
        ...data,
        tentor_id: profilTentor.id
    });

    return getProgramById(created.id);
}

// Update program: cek kepemilikan tentor_id tanpa memperbolehkan pemindahan kepemilikan program
async function updateProgram(userId, programId, payload) {
    if (!isPositiveInt(programId)) {
        throw new AppError(400, "ID program tidak valid.");
    }

    const data = validateProgramPayload(payload);

    const profilTentor = await db.ProfilTentor.findOne({
        where: { user_id: userId }
    });

    if (!profilTentor) {
        throw new AppError(403, "Profil tentor tidak ditemukan untuk akun ini.");
    }

    const program = await db.ProgramBimbel.findByPk(Number(programId));
    if (!program) {
        throw new AppError(404, "Program bimbingan tidak ditemukan.");
    }

    if (program.tentor_id !== profilTentor.id) {
        throw new AppError(403, "Anda tidak memiliki izin untuk mengubah program milik tentor lain.");
    }

    await program.update(data);
    return getProgramById(program.id);
}

// Hapus program: cek kepemilikan Tentor dan tolak (409 ON DELETE RESTRICT) jika sudah memiliki jadwal_sesi
async function deleteProgram(userId, programId) {
    if (!isPositiveInt(programId)) {
        throw new AppError(400, "ID program tidak valid.");
    }

    const profilTentor = await db.ProfilTentor.findOne({
        where: { user_id: userId }
    });

    if (!profilTentor) {
        throw new AppError(403, "Profil tentor tidak ditemukan untuk akun ini.");
    }

    const program = await db.ProgramBimbel.findByPk(Number(programId));
    if (!program) {
        throw new AppError(404, "Program bimbingan tidak ditemukan.");
    }

    if (program.tentor_id !== profilTentor.id) {
        throw new AppError(403, "Anda tidak memiliki izin untuk menghapus program milik tentor lain.");
    }

    const scheduleCount = await db.JadwalSesi.count({
        where: { program_id: program.id }
    });

    if (scheduleCount > 0) {
        throw new AppError(
            409,
            "Program tidak dapat dihapus karena telah memiliki riwayat jadwal sesi."
        );
    }

    try {
        await program.destroy();
    } catch (err) {
        if (err.name === "SequelizeForeignKeyConstraintError") {
            throw new AppError(
                409,
                "Program tidak dapat dihapus karena telah memiliki riwayat jadwal sesi."
            );
        }
        throw err;
    }
}

module.exports = {
    validateProgramPayload,
    listPrograms,
    listMyPrograms,
    getProgramById,
    createProgram,
    updateProgram,
    deleteProgram
};
