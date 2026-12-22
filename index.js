require("dotenv").config();

const express = require("express");
const connectDatabase = require("./config/db");
const swaggerRoutes = require("./docs/swagger");
const apiRoutes = require("./routes/api");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

const app = express();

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

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Endpoint informasi dasar & dokumentasi Swagger dapat diakses tanpa login dan tanpa koneksi DB.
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

app.use(swaggerRoutes);

let databaseReady = false;
let databasePromise = null;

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

app.use("/api", apiRoutes);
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
