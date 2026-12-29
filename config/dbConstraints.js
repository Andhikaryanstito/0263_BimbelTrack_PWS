// Daftar aturan CHECK PostgreSQL sesuai Kamus Data SRS BimbelTrack (menjaga integritas data langsung di level DB)
const CHECK_CONSTRAINTS = [
    {
        table: "users",
        name: "chk_users_role",
        definition: "CHECK (role IN ('siswa', 'tentor'))"
    },
    {
        table: "program_bimbel",
        name: "chk_program_jumlah_sesi",
        definition: "CHECK (jumlah_sesi > 0)"
    },
    {
        table: "program_bimbel",
        name: "chk_program_biaya",
        definition: "CHECK (biaya >= 0)"
    },
    {
        table: "jadwal_sesi",
        name: "chk_jadwal_jam_selesai",
        definition: "CHECK (jam_selesai > jam_mulai)"
    },
    {
        table: "jadwal_sesi",
        name: "chk_jadwal_metode_belajar",
        definition: "CHECK (metode_belajar IN ('Tatap Muka', 'Online'))"
    },
    {
        table: "jadwal_sesi",
        name: "chk_jadwal_status_sesi",
        definition: "CHECK (status_sesi IN ('Menunggu', 'Terjadwal', 'Ditolak', 'Dibatalkan', 'Selesai'))"
    },
    {
        table: "catatan_evaluasi",
        name: "chk_evaluasi_status_kehadiran",
        definition: "CHECK (status_kehadiran IN ('Hadir', 'Izin', 'Alpa'))"
    },
    {
        table: "catatan_evaluasi",
        name: "chk_evaluasi_nilai_latihan",
        definition: "CHECK ((status_kehadiran = 'Hadir' AND nilai_latihan BETWEEN 0 AND 100) OR (status_kehadiran IN ('Izin', 'Alpa') AND nilai_latihan IS NULL))"
    }
];

// Memasang tiap constraint CHECK jika belum ada di database (aman dijalankan berulang kali)
async function ensurePostgresConstraints(sequelize) {
    if (sequelize.getDialect() !== "postgres") {
        return;
    }

    for (const item of CHECK_CONSTRAINTS) {
        const sql = `
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint
                    WHERE conname = '${item.name}'
                ) THEN
                    ALTER TABLE "${item.table}"
                    ADD CONSTRAINT "${item.name}" ${item.definition};
                END IF;
            END
            $$;
        `;
        await sequelize.query(sql);
    }
}

module.exports = {
    CHECK_CONSTRAINTS,
    ensurePostgresConstraints
};
