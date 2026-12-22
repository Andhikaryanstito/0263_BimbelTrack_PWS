// Smoke test dokumentasi OpenAPI, Swagger UI, routing, proteksi JWT, dan RBAC tanpa database asli.
const assert = require("node:assert/strict");
const test = require("node:test");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "development";
process.env.DB_DIALECT = "postgres";
process.env.DB_USER = "postgres";
process.env.DB_PASS = "test";
process.env.DB_DATABASE = "bimbeltrack_test";
process.env.JWT_SECRET = "test-only-access-secret";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret";
delete process.env.POSTGRES_URL;

let databaseCalls = 0;
const dbPath = require.resolve("../config/db");
require.cache[dbPath] = {
    id: dbPath,
    filename: dbPath,
    loaded: true,
    exports: async () => {
        databaseCalls += 1;
    }
};

const app = require("../index");
const apiRouter = require("../routes/api");

function extractMountPrefix(layer) {
    if (typeof layer.rawPath === "string") {
        return layer.rawPath;
    }
    if (typeof layer.path === "string") {
        return layer.path;
    }
    if (layer.regexp) {
        const match = String(layer.regexp).match(/\\\/([a-zA-Z0-9_-]+)/);
        if (match) {
            return `/${match[1]}`;
        }
    }
    return "";
}

function collectRoutes(router, prefix = "") {
    const operations = [];

    for (const layer of router.stack) {
        if (layer.route) {
            const routePath = layer.route.path === "/" ? "" : layer.route.path;
            const fullPath = `${prefix}${routePath}`.replace(/:(\w+)/g, "{$1}");
            for (const method of Object.keys(layer.route.methods)) {
                operations.push(`${method} ${fullPath}`);
            }
        } else if (layer.handle && Array.isArray(layer.handle.stack)) {
            const mountPrefix = extractMountPrefix(layer);
            operations.push(...collectRoutes(layer.handle, `${prefix}${mountPrefix}`));
        }
    }

    return operations;
}

const PUBLIC_PATHS = ["/auth/register", "/auth/login", "/auth/refresh"];

test("Swagger UI, OpenAPI 3.0.3, kecocokan 21 operasi, JWT, dan RBAC", async () => {
    const server = app.listen(0, "127.0.0.1");

    try {
        await new Promise((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });

        const base = `http://127.0.0.1:${server.address().port}`;

        // 1. Root info & Swagger docs dapat diakses tanpa koneksi DB
        const rootRes = await fetch(`${base}/`);
        assert.equal(rootRes.status, 200);
        const rootJson = await rootRes.json();
        assert.equal(rootJson.success, true);

        const docsRes = await fetch(`${base}/api-docs`);
        assert.equal(docsRes.status, 200);
        assert.match(await docsRes.text(), /SwaggerUIBundle/);

        const openApiRes = await fetch(`${base}/openapi.json`);
        assert.equal(openApiRes.status, 200);
        const spec = await openApiRes.json();

        assert.equal(spec.openapi, "3.0.3");
        assert.equal(spec.servers[0].url, "/api");
        assert.equal(databaseCalls, 0);

        // 2. Pastikan 100% route Express cocok dengan docs/openapi.json
        const actual = collectRoutes(apiRouter).sort();
        const documented = Object.entries(spec.paths)
            .flatMap(([p, ops]) => Object.keys(ops).map((m) => `${m} ${p}`))
            .sort();

        assert.deepEqual(documented, actual);
        assert.equal(documented.length, 21);

        // 3. Pastikan skema keamanan public vs protected sesuai
        for (const [routePath, ops] of Object.entries(spec.paths)) {
            for (const op of Object.values(ops)) {
                const expectedSecurity = PUBLIC_PATHS.includes(routePath)
                    ? []
                    : [{ bearerAuth: [] }];
                assert.deepEqual(op.security, expectedSecurity);
            }
        }

        // 4. Pastikan seluruh $ref schema valid
        const verifyRefs = (node) => {
            if (!node || typeof node !== "object") return;
            if (node.$ref) {
                const schemaName = node.$ref.split("/").pop();
                assert.ok(spec.components.schemas[schemaName], `Missing schema: ${node.$ref}`);
            }
            for (const child of Object.values(node)) {
                verifyRefs(child);
            }
        };
        verifyRefs(spec);

        // 5. Proteksi JWT tanpa token harus 401
        const unauthRes = await fetch(`${base}/api/programs`);
        assert.equal(unauthRes.status, 401);
        const unauthBody = await unauthRes.json();
        assert.equal(unauthBody.message, "Authorization token tidak ditemukan.");
        assert.equal(databaseCalls, 1);

        // 6. RBAC: token siswa tidak boleh mengakses endpoint khusus tentor (403)
        const siswaToken = jwt.sign(
            { id: 2, email: "siswa@test.id", role: "siswa", nama_lengkap: "Siswa Test", type: "access" },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );
        const forbiddenTentorRes = await fetch(`${base}/api/tentor/profil`, {
            headers: { Authorization: `Bearer ${siswaToken}` }
        });
        assert.equal(forbiddenTentorRes.status, 403);

        // 7. RBAC: token tentor tidak boleh memesan jadwal sesi khusus siswa (403)
        const tentorToken = jwt.sign(
            { id: 1, email: "tentor@test.id", role: "tentor", nama_lengkap: "Tentor Test", type: "access" },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );
        const forbiddenSiswaRes = await fetch(`${base}/api/jadwal`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${tentorToken}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        });
        assert.equal(forbiddenSiswaRes.status, 403);

        // 8. Validasi input kosong pada login & register harus 400
        const loginRes = await fetch(`${base}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({})
        });
        assert.equal(loginRes.status, 400);

        const registerRes = await fetch(`${base}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nama_lengkap: "Andi", email: "andi@test.id", password: "123", role: "admin" })
        });
        assert.equal(registerRes.status, 400);

        // 9. Endpoint tidak dikenal harus 404 JSON
        const notFoundRes = await fetch(`${base}/api/tidak-ada`);
        assert.equal(notFoundRes.status, 404);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
});
