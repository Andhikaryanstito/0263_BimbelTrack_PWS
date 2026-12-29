// Model Sequelize untuk tabel 'jadwal_sesi' (pemesanan les privat 1-on-1 beserta statusnya)
module.exports = (sequelize, DataTypes) => {
    const JadwalSesi = sequelize.define(
        "JadwalSesi",
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            program_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: {
                    model: "program_bimbel",
                    key: "id"
                },
                onDelete: "RESTRICT"
            },
            siswa_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: {
                    model: "users",
                    key: "id"
                },
                onDelete: "RESTRICT"
            },
            tanggal: {
                type: DataTypes.DATEONLY,
                allowNull: false
            },
            jam_mulai: {
                type: DataTypes.TIME,
                allowNull: false
            },
            jam_selesai: {
                type: DataTypes.TIME,
                allowNull: false
            },
            metode_belajar: {
                type: DataTypes.STRING(20),
                allowNull: false,
                validate: {
                    isIn: [["Tatap Muka", "Online"]]
                }
            },
            status_sesi: {
                type: DataTypes.STRING(20),
                allowNull: false,
                defaultValue: "Menunggu",
                validate: {
                    isIn: [["Menunggu", "Terjadwal", "Ditolak", "Dibatalkan", "Selesai"]]
                }
            }
        },
        {
            tableName: "jadwal_sesi",
            timestamps: false
        }
    );

    // Relasi: merujuk 1 program_bimbel & 1 siswa (users), menghasilkan 0..1 catatan_evaluasi
    JadwalSesi.associate = (models) => {
        JadwalSesi.belongsTo(models.ProgramBimbel, {
            foreignKey: "program_id",
            as: "program",
            onDelete: "RESTRICT"
        });
        JadwalSesi.belongsTo(models.User, {
            foreignKey: "siswa_id",
            as: "siswa",
            onDelete: "RESTRICT"
        });
        JadwalSesi.hasOne(models.CatatanEvaluasi, {
            foreignKey: "jadwal_sesi_id",
            as: "evaluasi",
            onDelete: "RESTRICT"
        });
    };

    return JadwalSesi;
};
