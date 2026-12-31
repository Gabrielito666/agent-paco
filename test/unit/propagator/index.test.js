const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Checker = require("#src/checker/index.js");
const Propagator = require("#src/propagator/index.js");

class FileStub extends Checker
{
	/**@param {string} name*/
	constructor(name)
	{
		super(name, "file");
	}
}

class FolderStub extends Checker
{
	/**@param {string} name*/
	constructor(name)
	{
		super(name, "folder");
	}
}

const CHECKERS = [
	new FileStub("all"),
	new FileStub("src-only"),
	new FileStub("jsx"),
	new FileStub("json"),
	new FolderStub("structure"),
	new FolderStub("src-structure")
];

const CONFIG = {
	import: [],
	cwd: {
		$checkers: ["all", "structure"],
		"*.jsx": { $checkers: ["jsx"] },
		"**/*.json": { $checkers: ["json:pretty"] },
		src: {
			$checkers: ["src-only", "src-structure"],
			util: { $omit: ["all"] },
			"ghost.js": { $checkers: ["all"] }
		}
	}
};

const SPREAD = ["js", "jsx", "json"];

/** builds a small fixture tree and runs the propagator on it */
const fixture = (config = CONFIG) =>
{
	const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "paco-"));

	fs.mkdirSync(path.join(cwd, "src", "util"), { recursive: true });
	fs.writeFileSync(path.join(cwd, "index.js"), "");
	fs.writeFileSync(path.join(cwd, "view.jsx"), "");
	fs.writeFileSync(path.join(cwd, "notes.txt"), "");
	fs.writeFileSync(path.join(cwd, "src", "core.js"), "");
	fs.writeFileSync(path.join(cwd, "src", "util", "thing.js"), "");
	fs.writeFileSync(path.join(cwd, "src", "util", "deep.json"), "");

	const result = new Propagator(config, CHECKERS, SPREAD).run(cwd);

	if(result instanceof Message)
	{
		return { cwd, result, paths: result };
	}

	const paths = result.entries.map(entry =>
	[
		entry.type,
		entry.path,
		entry.checkers.map(ref => ref.args ? `${ref.checker.name}:${ref.args.join(",")}` : ref.checker.name).sort().join(",")
	]);

	return { cwd, result, paths };
};

test("cascades file checkers and keeps folder checkers on their own node", (t) =>
{
	const { cwd, paths } = fixture();
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));

	assert.deepStrictEqual(paths, [
		["folder", "./", "structure"],
		["file", "./index.js", "all"],
		["folder", "./src", "src-structure"],
		["file", "./src/core.js", "all,src-only"],
		["file", "./src/util/deep.json", "json:pretty,src-only"],
		["file", "./src/util/thing.js", "src-only"],
		["file", "./view.jsx", "all,jsx"]
	]);
});

test("lists config keys missing on disk and ignores out of spread files", (t) =>
{
	const { cwd, result } = fixture();
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));

	assert.deepStrictEqual(result.missing, ["./src/ghost.js"]);
	assert.ok(!result.entries.some(entry => entry.path.includes("notes.txt")));
});

test("returns an Error message for a checker that was never inherited", (t) =>
{
	const config = structuredClone(CONFIG);
	config.cwd.src.util.$omit = ["jsx"];
	const { cwd, result } = fixture(config);
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));

	assert.ok(result instanceof Message.Error);
	assert.match(result.text, /omits checker “jsx”, which it never inherits/);
});

test("returns an Error message for an empty argument list", (t) =>
{
	const config = structuredClone(CONFIG);
	config.cwd.$checkers.push("all:");
	const { cwd, result } = fixture(config);
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));

	assert.ok(result instanceof Message.Error);
	assert.match(result.text, /declares an empty argument list/);
});

test("expands $alias references, nested included", (t) =>
{
	const config = structuredClone(CONFIG);
	config.alias = { extra: ["jsx"], envoltorio: ["$alias/extra"] };
	config.cwd["*.jsx"].$checkers = ["$alias/envoltorio"];
	const { cwd, paths } = fixture(config);
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));

	const view = paths.find(entry => entry[1] === "./view.jsx");
	assert.deepStrictEqual(view, ["file", "./view.jsx", "all,jsx"]);
});

test("rejects unknown aliases and cycles", (t) =>
{
	const desconocido = structuredClone(CONFIG);
	desconocido.alias = {};
	desconocido.cwd.$checkers = ["$alias/fantasma"];
	const r1 = fixture(desconocido);
	t.after(() => fs.rmSync(r1.cwd, { recursive: true, force: true }));
	assert.ok(r1.result instanceof Message.Error);
	assert.match(r1.result.text, /unknown alias “fantasma”/);

	const ciclico = structuredClone(CONFIG);
	ciclico.alias = { loop: ["$alias/loop"] };
	ciclico.cwd.$checkers = ["$alias/loop"];
	const r2 = fixture(ciclico);
	t.after(() => fs.rmSync(r2.cwd, { recursive: true, force: true }));
	assert.ok(r2.result instanceof Message.Error);
	assert.match(r2.result.text, /references itself/);
});

test("returns an Error message for duplicate checker names", () =>
{
	const duplicado = new Propagator({ import: [], cwd: {} }, [new FileStub("duplicado"), new FileStub("duplicado")], SPREAD);
	const err = duplicado.run(process.cwd());
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /duplicate checker name “duplicado”/);
});

test("returns an Error message for a checker not present in the instances", (t) =>
{
	const config = structuredClone(CONFIG);
	config.cwd.$checkers.push("fantasma");
	const { cwd, result } = fixture(config);
	t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));

	assert.ok(result instanceof Message.Error);
	assert.match(result.text, /Checker “fantasma” of “cwd” was not imported/);
});
