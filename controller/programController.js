const programService = require("../services/programService");
const { sendSuccess } = require("../utils/response");

// Controller program bimbel: menangani endpoint CRUDS katalog program dan program milik tentor
async function listPrograms(req, res, next) {
    try {
        const programs = await programService.listPrograms(req.query.q);
        const message = programs.length === 0
            ? (req.query.q ? "Program tidak ditemukan." : "Belum ada program tersedia.")
            : "Berhasil mengambil daftar program bimbingan.";
        return sendSuccess(res, 200, message, programs);
    } catch (error) {
        return next(error);
    }
}

async function listMyPrograms(req, res, next) {
    try {
        const programs = await programService.listMyPrograms(req.user.id);
        const message = programs.length === 0
            ? "Belum ada program yang Anda kelola."
            : "Berhasil mengambil daftar program milik tentor.";
        return sendSuccess(res, 200, message, programs);
    } catch (error) {
        return next(error);
    }
}

async function getProgramById(req, res, next) {
    try {
        const program = await programService.getProgramById(req.params.id);
        return sendSuccess(res, 200, "Berhasil mengambil detail program bimbingan.", program);
    } catch (error) {
        return next(error);
    }
}

async function createProgram(req, res, next) {
    try {
        const program = await programService.createProgram(req.user.id, req.body || {});
        return sendSuccess(res, 201, "Program bimbingan berhasil ditambahkan.", program);
    } catch (error) {
        return next(error);
    }
}

async function updateProgram(req, res, next) {
    try {
        const program = await programService.updateProgram(req.user.id, req.params.id, req.body || {});
        return sendSuccess(res, 200, "Program bimbingan berhasil diperbarui.", program);
    } catch (error) {
        return next(error);
    }
}

async function deleteProgram(req, res, next) {
    try {
        await programService.deleteProgram(req.user.id, req.params.id);
        return sendSuccess(res, 200, "Program bimbingan berhasil dihapus.");
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    listPrograms,
    listMyPrograms,
    getProgramById,
    createProgram,
    updateProgram,
    deleteProgram
};
