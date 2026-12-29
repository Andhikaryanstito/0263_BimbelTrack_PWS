// Model Sequelize untuk tabel 'profil_tentor' (data profil dan panduan jam mengajar Tentor)
module.exports = (sequelize, DataTypes) => {
    const ProfilTentor = sequelize.define(
        "ProfilTentor",
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            user_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                unique: true,
                references: {
                    model: "users",
                    key: "id"
                },
                onDelete: "RESTRICT"
            },
            gelar_akademik: {
                type: DataTypes.STRING(50),
                allowNull: false
            },
            keahlian_mapel: {
                type: DataTypes.STRING(100),
                allowNull: false
            },
            jadwal_ketersediaan: {
                type: DataTypes.TEXT,
                allowNull: false
            },
            kontak_telepon: {
                type: DataTypes.STRING(20),
                allowNull: false
            }
        },
        {
            tableName: "profil_tentor",
            timestamps: false
        }
    );

    // Relasi: milik 1 users (1:0..1) dan mengelola banyak program_bimbel (1:0..N)
    ProfilTentor.associate = (models) => {
        ProfilTentor.belongsTo(models.User, {
            foreignKey: "user_id",
            as: "user",
            onDelete: "RESTRICT"
        });
        ProfilTentor.hasMany(models.ProgramBimbel, {
            foreignKey: "tentor_id",
            as: "programs",
            onDelete: "RESTRICT"
        });
    };

    return ProfilTentor;
};
