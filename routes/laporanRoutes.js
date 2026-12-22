const express = require("express");
const laporanController = require("../controller/laporanController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", authMiddleware, authorizeRoles("siswa", "tentor"), laporanController.getLaporan);

module.exports = router;
