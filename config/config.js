require("dotenv").config();

// Konfigurasi mode development: jika POSTGRES_URL diisi pakai Supabase, jika kosong pakai PostgreSQL lokal
const development = process.env.POSTGRES_URL
    ? {
        use_env_variable: "POSTGRES_URL",
        dialect: "postgres",
        timezone: "+07:00",
        dialectOptions: {
            ssl: {
                require: true,
                rejectUnauthorized: false
            }
        }
    }
    : {
        username: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_DATABASE,
        host: process.env.DB_HOST || "127.0.0.1",
        port: Number(process.env.DB_PORT || 5432),
        dialect: process.env.DB_DIALECT || "postgres",
        timezone: "+07:00"
    };

// Konfigurasi mode production (Vercel + Supabase PostgreSQL dengan koneksi SSL)
const production = {
    use_env_variable: "POSTGRES_URL",
    dialect: "postgres",
    timezone: "+07:00",
    logging: false,
    dialectOptions: {
        ssl: {
            require: true,
            rejectUnauthorized: false
        }
    }
};

module.exports = {
    development,
    production
};
