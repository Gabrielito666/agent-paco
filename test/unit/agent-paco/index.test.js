const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const AgentPaco = require("#src/agent-paco/index.js");

const SRC = path.join(__dirname, "..", "..", "..", "src");
const FILE_CHECKER = JSON.stringify(path.join(SRC, "file-checker", "index.js"));

/* mini project: one local checker file and one suite package exporting an array */
const base = fs.mkdtempSync(path.join(os.tmpdir(), "paco-import-"));
fs.mkdirSync(path.join(base, "checkers"), { recursive: true });
fs.writeFileSync(path.join(base, "checkers", "mi.js"), `
const FileChecker = require(${FILE_CHECKER});
module.exports = class Mi extends FileChecker
{
	constructor(){ super("mi"); }
	validate(){}
};
`);
fs.mkdirSync(path.join(base, "node_modules", "mi-paquete"), { recursive: true });
fs.writeFileSync(path.join(base, "node_modules", "mi-paquete", "package.json"), JSON.stringify({ name: "mi-paquete", main: "index.js" }));
fs.writeFileSync(path.join(base, "node_modules", "mi-paquete", "index.js"), `
const FileChecker = require(${FILE_CHECKER});
class Uno extends FileChecker
{
	constructor(){ super("uno"); }
	validate(){}
}
class Dos extends FileChecker
{
	constructor(){ super("dos"); }
	validate(){}
}
module.exports = [Uno, Dos];
`);

const inProject = (fn) =>
{
	const previous = process.cwd();
	process.chdir(base);
	try
	{
		return fn();
	}
	finally
	{
		process.chdir(previous);
	}
};

const importCheckers = (entries) => inProject(() => new AgentPaco().importCheckers(path.join(base, "agent-paco.json"), { import: entries }));

test("imports a local checker file relative to the config", () =>
{
	const result = importCheckers(["./checkers/mi.js"]);
	assert.ok(Array.isArray(result));
	assert.equal(result[0].name, "mi");
	assert.equal(result[0].type, "file");
});

test("imports a suite package through its array export", () =>
{
	const result = importCheckers(["$packages/mi-paquete"]);
	assert.ok(Array.isArray(result));
	assert.deepStrictEqual(result.map(checker => checker.name), ["uno", "dos"]);
});

test("picks a single suite checker by its real name", () =>
{
	const result = importCheckers(["$packages/mi-paquete/uno"]);
	assert.ok(Array.isArray(result));
	assert.deepStrictEqual(result.map(checker => checker.name), ["uno"]);
});

test("offers the available names when the picked one doesn’t exist", () =>
{
	const err = importCheckers(["$packages/mi-paquete/tres"]);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /has no checker “tres”, it offers: uno, dos/);
});

test("reports a package that can’t be loaded", () =>
{
	const err = importCheckers(["$packages/no-existe"]);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /couldn’t be loaded/);
});

test("reports exports that aren’t checkers", () =>
{
	fs.writeFileSync(path.join(base, "checkers", "basura.js"), `module.exports = { nope: true };\n`);
	const err = importCheckers(["./checkers/basura.js"]);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /doesn’t export a checker class or an array/);
});
