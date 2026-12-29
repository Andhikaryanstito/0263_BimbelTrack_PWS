const express = require("express");
const laporanController = require("../controller/laporanController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// Route laporan: mengembalikan data JSON rekap sesuai role pada JWT (siswa atau tentor)
router.get("/", authMiddleware, authorizeRoles("siswa", "tentor"), laporanController.getLaporan);

module.exports = router;
