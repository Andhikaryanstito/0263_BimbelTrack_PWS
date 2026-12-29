// Memuat variabel environment dari file .env (untuk lokal)
require("dotenv").config();

const express = require("express");
const connectDatabase = require("./config/db");
const swaggerRoutes = require("./docs/swagger");
const apiRoutes = require("./routes/api");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

const app = express();

// Middleware CORS: mengizinkan akses API dari browser (Swagger UI), Postman, atau aplikasi Android
app.use((req, res, next) => {
    const allowedOrigin = process.env.CORS_ORIGIN || "*";
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (req.method === "OPTIONS") {
        return res.status(204).end();
    }
    return next();
});

// Middleware parser untuk membaca body request berformat JSON dan URL-encoded
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route root: menampilkan informasi status API & link dokumentasi tanpa login / tanpa koneksi DB
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "BimbelTrack REST API aktif.",
        data: {
            project: "0263_BimbelTrack_PWS",
            swagger_ui: "/api-docs",
            openapi_json: "/openapi.json",
            api_base: "/api"
        }
    });
});

// Memasang route dokumentasi Swagger UI (/api-docs) dan spesifikasi (/openapi.json)
app.use(swaggerRoutes);

// Flag agar koneksi & sinkronisasi database cukup dijalankan sekali per instance serverless
let databaseReady = false;
let databasePromise = null;

// Middleware inisialisasi database sebelum menangani endpoint /api/*
app.use(async (req, res, next) => {
    try {
        if (!databaseReady) {
            if (!databasePromise) {
                databasePromise = connectDatabase();
            }

            await databasePromise;
            databaseReady = true;
        }

        return next();
    } catch (error) {
        console.error("Database initialization failed:", error.message);
        databasePromise = null;

        return res.status(500).json({
            success: false,
            message: "Database initialization failed."
        });
    }
});

// Seluruh endpoint bisnis BimbelTrack diawali prefix /api
app.use("/api", apiRoutes);

// Handler jika endpoint tidak ditemukan (404) dan handler error global
app.use(notFoundHandler);
app.use(errorHandler);

// Jalankan server ketika index.js dieksekusi langsung di komputer lokal.
// Vercel tetap dapat mengimpor app melalui module.exports tanpa membuka port tambahan.
if (require.main === module && !process.env.VERCEL) {
    const port = process.env.PORT || 3000;
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
        console.log(`Swagger UI: http://localhost:${port}/api-docs`);
    });
}

module.exports = app;
