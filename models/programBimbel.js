// Model Sequelize untuk tabel 'program_bimbel' (katalog layanan les yang dikelola Tentor)
module.exports = (sequelize, DataTypes) => {
    const ProgramBimbel = sequelize.define(
        "ProgramBimbel",
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            tentor_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: {
                    model: "profil_tentor",
                    key: "id"
                },
                onDelete: "RESTRICT"
            },
            nama_program: {
                type: DataTypes.STRING(100),
                allowNull: false
            },
            kategori_mapel: {
                type: DataTypes.STRING(50),
                allowNull: false
            },
            jenjang_pendidikan: {
                type: DataTypes.STRING(30),
                allowNull: false
            },
            deskripsi: {
                type: DataTypes.TEXT,
                allowNull: true
            },
            jumlah_sesi: {
                type: DataTypes.INTEGER,
                allowNull: false,
                validate: {
                    min: 1
                }
            },
            biaya: {
                type: DataTypes.DECIMAL(10, 2),
                allowNull: false,
                validate: {
                    min: 0
                }
            }
        },
        {
            tableName: "program_bimbel",
            timestamps: false
        }
    );

    // Relasi: dimiliki 1 profil_tentor dan bisa dipilih di banyak jadwal_sesi (ON DELETE RESTRICT)
    ProgramBimbel.associate = (models) => {
        ProgramBimbel.belongsTo(models.ProfilTentor, {
            foreignKey: "tentor_id",
            as: "tentor",
            onDelete: "RESTRICT"
        });
        ProgramBimbel.hasMany(models.JadwalSesi, {
            foreignKey: "program_id",
            as: "jadwal_sesi",
            onDelete: "RESTRICT"
        });
    };

    return ProgramBimbel;
};
