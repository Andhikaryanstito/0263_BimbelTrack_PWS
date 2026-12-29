const express = require("express");
const jadwalController = require("../controller/jadwalController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// Route jadwal sesi: lihat & batal boleh kedua peran; pesan/reschedule khusus siswa; konfirmasi status khusus tentor
router.get("/", authMiddleware, authorizeRoles("siswa", "tentor"), jadwalController.listJadwal);
router.post("/", authMiddleware, authorizeRoles("siswa"), jadwalController.createJadwal);
router.put("/:id", authMiddleware, authorizeRoles("siswa"), jadwalController.rescheduleJadwal);
router.put("/:id/status", authMiddleware, authorizeRoles("tentor"), jadwalController.confirmJadwalStatus);
router.put("/:id/batal", authMiddleware, authorizeRoles("siswa", "tentor"), jadwalController.cancelJadwal);

module.exports = router;
