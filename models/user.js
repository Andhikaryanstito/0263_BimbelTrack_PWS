module.exports = (sequelize, DataTypes) => {
    const User = sequelize.define(
        "User",
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            nama_lengkap: {
                type: DataTypes.STRING(100),
                allowNull: false
            },
            email: {
                type: DataTypes.STRING(100),
                allowNull: false,
                unique: true,
                validate: {
                    isEmail: true
                }
            },
            password_hash: {
                type: DataTypes.STRING(255),
                allowNull: false
            },
            role: {
                type: DataTypes.STRING(20),
                allowNull: false,
                validate: {
                    isIn: [["siswa", "tentor"]]
                }
            },
            refresh_token: {
                type: DataTypes.TEXT,
                allowNull: true
            },
            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: sequelize.literal("CURRENT_TIMESTAMP")
            }
        },
        {
            tableName: "users",
            timestamps: false
        }
    );

    User.associate = (models) => {
        User.hasOne(models.ProfilTentor, {
            foreignKey: "user_id",
            as: "profil_tentor",
            onDelete: "RESTRICT"
        });
        User.hasMany(models.JadwalSesi, {
            foreignKey: "siswa_id",
            as: "jadwal_siswa",
            onDelete: "RESTRICT"
        });
    };

    return User;
};
