const express = require("express");
const evaluasiController = require("../controller/evaluasiController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", authMiddleware, authorizeRoles("siswa", "tentor"), evaluasiController.listEvaluasi);
router.post("/", authMiddleware, authorizeRoles("tentor"), evaluasiController.createEvaluasi);
router.put("/:id", authMiddleware, authorizeRoles("tentor"), evaluasiController.updateEvaluasi);

module.exports = router;
