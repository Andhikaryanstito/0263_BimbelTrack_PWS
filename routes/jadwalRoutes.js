const express = require("express");
const jadwalController = require("../controller/jadwalController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", authMiddleware, authorizeRoles("siswa", "tentor"), jadwalController.listJadwal);
router.post("/", authMiddleware, authorizeRoles("siswa"), jadwalController.createJadwal);
router.put("/:id", authMiddleware, authorizeRoles("siswa"), jadwalController.rescheduleJadwal);
router.put("/:id/status", authMiddleware, authorizeRoles("tentor"), jadwalController.confirmJadwalStatus);
router.put("/:id/batal", authMiddleware, authorizeRoles("siswa", "tentor"), jadwalController.cancelJadwal);

module.exports = router;
