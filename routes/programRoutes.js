const express = require("express");
const programController = require("../controller/programController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// Route katalog program bimbel: lihat/cari boleh siswa & tentor; kelola (me, POST, PUT, DELETE) khusus tentor
router.get("/", authMiddleware, authorizeRoles("siswa", "tentor"), programController.listPrograms);
router.get("/me", authMiddleware, authorizeRoles("tentor"), programController.listMyPrograms);
router.get("/:id", authMiddleware, authorizeRoles("siswa", "tentor"), programController.getProgramById);
router.post("/", authMiddleware, authorizeRoles("tentor"), programController.createProgram);
router.put("/:id", authMiddleware, authorizeRoles("tentor"), programController.updateProgram);
router.delete("/:id", authMiddleware, authorizeRoles("tentor"), programController.deleteProgram);

module.exports = router;
