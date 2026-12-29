const express = require("express");
const profilTentorController = require("../controller/profilTentorController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// Route profil tentor: wajib login dan hanya dapat diakses oleh role 'tentor'
router.get("/profil", authMiddleware, authorizeRoles("tentor"), profilTentorController.getMyProfile);
router.put("/profil", authMiddleware, authorizeRoles("tentor"), profilTentorController.upsertMyProfile);

module.exports = router;
