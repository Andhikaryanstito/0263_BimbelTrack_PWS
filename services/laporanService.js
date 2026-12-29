const db = require("../models");
const { getNowWibParts } = require("../utils/dateTime");

// Menyusun data JSON laporan perkembangan belajar Siswa atau rekap mengajar Tentor (untuk diekspor PDF di client)
async function getLaporan(user) {
    const { dateTimeKey: generatedAtWib } = getNowWibParts();

    if (user.role === "siswa") {
        const siswa = await db.User.findByPk(user.id, {
            attributes: ["id", "nama_lengkap", "email", "role", "created_at"]
        });

        const sesiSelesai = await db.JadwalSesi.findAll({
            where: {
                siswa_id: user.id,
                status_sesi: "Selesai"
            },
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
                    model: db.CatatanEvaluasi,
                    as: "evaluasi"
                }
            ],
            order: [["tanggal", "DESC"], ["jam_mulai", "DESC"]]
        });

        let totalHadir = 0;
        let totalIzin = 0;
        let totalAlpa = 0;
        const nilaiList = [];

        const riwayatBelajar = sesiSelesai.map((sesi) => {
            const ev = sesi.evaluasi;
            if (ev) {
                if (ev.status_kehadiran === "Hadir") {
                    totalHadir += 1;
                    if (typeof ev.nilai_latihan === "number") {
                        nilaiList.push(ev.nilai_latihan);
                    }
                } else if (ev.status_kehadiran === "Izin") {
                    totalIzin += 1;
                } else if (ev.status_kehadiran === "Alpa") {
                    totalAlpa += 1;
                }
            }

            return {
                jadwal_sesi_id: sesi.id,
                tanggal: sesi.tanggal,
                jam_mulai: sesi.jam_mulai,
                jam_selesai: sesi.jam_selesai,
                metode_belajar: sesi.metode_belajar,
                nama_program: sesi.program?.nama_program || null,
                kategori_mapel: sesi.program?.kategori_mapel || null,
                nama_tentor: sesi.program?.tentor?.user?.nama_lengkap || null,
                status_kehadiran: ev?.status_kehadiran || null,
                nilai_latihan: ev?.nilai_latihan ?? null,
                catatan_evaluasi: ev?.catatan_evaluasi || null,
                tanggal_evaluasi: ev?.tanggal_evaluasi || null
            };
        });

        const rataRataNilai = nilaiList.length > 0
            ? Number((nilaiList.reduce((acc, val) => acc + val, 0) / nilaiList.length).toFixed(2))
            : null;

        return {
            role: "siswa",
            generated_at_wib: generatedAtWib,
            siswa,
            ringkasan: {
                total_sesi_selesai: sesiSelesai.length,
                total_hadir: totalHadir,
                total_izin: totalIzin,
                total_alpa: totalAlpa,
                rata_rata_nilai: rataRataNilai
            },
            riwayat_belajar: riwayatBelajar
        };
    }

    const tentorUser = await db.User.findByPk(user.id, {
        attributes: ["id", "nama_lengkap", "email", "role", "created_at"],
        include: [
            {
                model: db.ProfilTentor,
                as: "profil_tentor"
            }
        ]
    });

    const profilTentor = tentorUser?.profil_tentor || null;
    if (!profilTentor) {
        return {
            role: "tentor",
            generated_at_wib: generatedAtWib,
            tentor: tentorUser,
            ringkasan: {
                total_program: 0,
                total_sesi_terlaksana: 0,
                total_siswa_unik: 0,
                total_hadir: 0,
                total_izin: 0,
                total_alpa: 0
            },
            daftar_siswa: [],
            rekap_sesi: []
        };
    }

    const totalProgram = await db.ProgramBimbel.count({
        where: { tentor_id: profilTentor.id }
    });

    const sesiTerlaksana = await db.JadwalSesi.findAll({
        where: { status_sesi: "Selesai" },
        include: [
            {
                model: db.ProgramBimbel,
                as: "program",
                required: true,
                where: { tentor_id: profilTentor.id }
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
        ],
        order: [["tanggal", "DESC"], ["jam_mulai", "DESC"]]
    });

    let totalHadir = 0;
    let totalIzin = 0;
    let totalAlpa = 0;
    const siswaMap = new Map();

    const rekapSesi = sesiTerlaksana.map((sesi) => {
        const ev = sesi.evaluasi;
        if (ev) {
            if (ev.status_kehadiran === "Hadir") totalHadir += 1;
            else if (ev.status_kehadiran === "Izin") totalIzin += 1;
            else if (ev.status_kehadiran === "Alpa") totalAlpa += 1;
        }

        if (sesi.siswa) {
            if (!siswaMap.has(sesi.siswa.id)) {
                siswaMap.set(sesi.siswa.id, {
                    id: sesi.siswa.id,
                    nama_lengkap: sesi.siswa.nama_lengkap,
                    email: sesi.siswa.email,
                    jumlah_sesi: 0
                });
            }
            siswaMap.get(sesi.siswa.id).jumlah_sesi += 1;
        }

        return {
            jadwal_sesi_id: sesi.id,
            tanggal: sesi.tanggal,
            jam_mulai: sesi.jam_mulai,
            jam_selesai: sesi.jam_selesai,
            metode_belajar: sesi.metode_belajar,
            nama_program: sesi.program?.nama_program || null,
            kategori_mapel: sesi.program?.kategori_mapel || null,
            siswa: sesi.siswa || null,
            status_kehadiran: ev?.status_kehadiran || null,
            nilai_latihan: ev?.nilai_latihan ?? null,
            catatan_evaluasi: ev?.catatan_evaluasi || null,
            tanggal_evaluasi: ev?.tanggal_evaluasi || null
        };
    });

    return {
        role: "tentor",
        generated_at_wib: generatedAtWib,
        tentor: tentorUser,
        ringkasan: {
            total_program: totalProgram,
            total_sesi_terlaksana: sesiTerlaksana.length,
            total_siswa_unik: siswaMap.size,
            total_hadir: totalHadir,
            total_izin: totalIzin,
            total_alpa: totalAlpa
        },
        daftar_siswa: Array.from(siswaMap.values()),
        rekap_sesi: rekapSesi
    };
}

module.exports = {
    getLaporan
};
