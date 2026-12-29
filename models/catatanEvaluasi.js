// Model Sequelize untuk tabel 'catatan_evaluasi' (presensi, nilai 0-100/NULL, dan catatan belajar)
module.exports = (sequelize, DataTypes) => {
    const CatatanEvaluasi = sequelize.define(
        "CatatanEvaluasi",
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            jadwal_sesi_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                unique: true,
                references: {
                    model: "jadwal_sesi",
                    key: "id"
                },
                onDelete: "RESTRICT"
            },
            status_kehadiran: {
                type: DataTypes.STRING(15),
                allowNull: false,
                validate: {
                    isIn: [["Hadir", "Izin", "Alpa"]]
                }
            },
            nilai_latihan: {
                type: DataTypes.INTEGER,
                allowNull: true,
                validate: {
                    min: 0,
                    max: 100
                }
            },
            catatan_evaluasi: {
                type: DataTypes.TEXT,
                allowNull: true
            },
            tanggal_evaluasi: {
                type: DataTypes.DATEONLY,
                allowNull: false,
                defaultValue: sequelize.literal("CURRENT_DATE")
            }
        },
        {
            tableName: "catatan_evaluasi",
            timestamps: false
        }
    );

    // Relasi: 1 jadwal_sesi maksimal memiliki 1 catatan_evaluasi (UNIQUE jadwal_sesi_id)
    CatatanEvaluasi.associate = (models) => {
        CatatanEvaluasi.belongsTo(models.JadwalSesi, {
            foreignKey: "jadwal_sesi_id",
            as: "jadwal_sesi",
            onDelete: "RESTRICT"
        });
    };

    return CatatanEvaluasi;
};
