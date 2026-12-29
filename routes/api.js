const express = require("express");
const authRoutes = require("./authRoutes");
const tentorRoutes = require("./tentorRoutes");
const programRoutes = require("./programRoutes");
const jadwalRoutes = require("./jadwalRoutes");
const evaluasiRoutes = require("./evaluasiRoutes");
const laporanRoutes = require("./laporanRoutes");

const router = express.Router();

// Router induk: menggabungkan seluruh grup endpoint di bawah prefix /api
router.use("/auth", authRoutes);
router.use("/tentor", tentorRoutes);
router.use("/programs", programRoutes);
router.use("/jadwal", jadwalRoutes);
router.use("/evaluasi", evaluasiRoutes);
router.use("/laporan", laporanRoutes);

module.exports = router;
