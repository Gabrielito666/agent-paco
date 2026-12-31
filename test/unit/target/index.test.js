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

test("reads text and buffer lazily, sharing content across instances", (t) =>
{
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

	const file = path.join(dir, "cosa.txt");
	fs.writeFileSync(file, "hola paco");

	const first = new Target.File("./cosa.txt", file, null);
	const second = new Target.File("./cosa.txt", file, null);

	assert.equal(first.args, null);
	assert.equal(second.text, "hola paco");
	assert.equal(first.buffer.toString(), "hola paco");

	fs.writeFileSync(file, "cambiado");

	const third = new Target.File("./cosa.txt", file, null);
	assert.equal(third.text, "cambiado");
});

test("a folder target has no text", () =>
{
	const folder = new Target.Folder("./src", "/abs/src", null);

	assert.equal(folder.path, "./src");
	assert.equal(Reflect.has(folder, "text"), false);
});
