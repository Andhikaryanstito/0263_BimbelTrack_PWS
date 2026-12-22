const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

function getNowWibParts(now = new Date()) {
    const shifted = new Date(now.getTime() + WIB_OFFSET_MS);
    const year = shifted.getUTCFullYear();
    const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
    const day = String(shifted.getUTCDate()).padStart(2, "0");
    const hours = String(shifted.getUTCHours()).padStart(2, "0");
    const minutes = String(shifted.getUTCMinutes()).padStart(2, "0");
    const seconds = String(shifted.getUTCSeconds()).padStart(2, "0");

    return {
        date: `${year}-${month}-${day}`,
        time: `${hours}:${minutes}:${seconds}`,
        dateTimeKey: `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
    };
}

function isValidDateString(value) {
    if (typeof value !== "string" || !DATE_REGEX.test(value)) {
        return false;
    }

    const [year, month, day] = value.split("-").map(Number);
    const testDate = new Date(Date.UTC(year, month - 1, day));
    return (
        testDate.getUTCFullYear() === year &&
        testDate.getUTCMonth() + 1 === month &&
        testDate.getUTCDate() === day
    );
}

function normalizeTimeString(value) {
    if (typeof value !== "string") {
        return null;
    }

    const trimmed = value.trim();
    const match = TIME_REGEX.exec(trimmed);
    if (!match) {
        return null;
    }

    const hours = match[1];
    const minutes = match[2];
    const seconds = match[3] || "00";
    return `${hours}:${minutes}:${seconds}`;
}

function toWibDateTimeKey(tanggal, jam) {
    const normalizedTime = normalizeTimeString(jam);
    if (!isValidDateString(tanggal) || !normalizedTime) {
        return null;
    }
    return `${tanggal} ${normalizedTime}`;
}

function isFutureWib(tanggal, jam, now = new Date()) {
    const targetKey = toWibDateTimeKey(tanggal, jam);
    if (!targetKey) {
        return false;
    }
    const { dateTimeKey } = getNowWibParts(now);
    return targetKey > dateTimeKey;
}

function hasPassedWib(tanggal, jam, now = new Date()) {
    const targetKey = toWibDateTimeKey(tanggal, jam);
    if (!targetKey) {
        return false;
    }
    const { dateTimeKey } = getNowWibParts(now);
    return targetKey <= dateTimeKey;
}

function isPositiveInt(value) {
    const num = Number(value);
    return Number.isInteger(num) && num > 0;
}

module.exports = {
    getNowWibParts,
    isValidDateString,
    normalizeTimeString,
    toWibDateTimeKey,
    isFutureWib,
    hasPassedWib,
    isPositiveInt
};
