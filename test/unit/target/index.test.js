const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Target = require("#src/target/index.js");

test("exposes path, absolute and args without touching the disk", () =>
{
	const target = new Target.File("./x.js", "/abs/x.js", ["a", "b"]);

	assert.equal(target.path, "./x.js");
	assert.equal(target.absolute, "/abs/x.js");
	assert.deepStrictEqual(target.args, ["a", "b"]);
});

test("reads text and buffer lazily and caches the content", (t) =>
{
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

	const file = path.join(dir, "cosa.txt");
	fs.writeFileSync(file, "hola paco");

	const target = new Target.File("./cosa.txt", file, null);

	assert.equal(target.args, null);
	assert.equal(target.text, "hola paco");

	fs.writeFileSync(file, "cambiado");

	assert.equal(target.text, "hola paco");
	assert.equal(target.buffer.toString(), "hola paco");
});

test("a folder target has no text", () =>
{
	const folder = new Target.Folder("./src", "/abs/src", null);

	assert.equal(folder.path, "./src");
	assert.equal(Reflect.has(folder, "text"), false);
});
