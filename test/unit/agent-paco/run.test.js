const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const AgentPaco = require("#src/agent-paco/index.js");

const SRC = path.join(__dirname, "..", "..", "..", "src");
const FILE_CHECKER = JSON.stringify(path.join(SRC, "file-checker", "index.js"));

/* three files checked by a stub that resolves in reverse order: 1.js the slowest */
const buildProject = (checkerBody) =>
{
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-run-"));
	fs.writeFileSync(path.join(dir, "1.js"), "const uno = 1;\n");
	fs.writeFileSync(path.join(dir, "2.js"), "const dos = 1;\n");
	fs.writeFileSync(path.join(dir, "3.js"), "const tres = 1;\n");
	fs.writeFileSync(path.join(dir, "lento.js"), checkerBody);
	const configPath = path.join(dir, "agent-paco.json");
	fs.writeFileSync(configPath, JSON.stringify({ import: ["./lento.js"], cwd: { $checkers: ["lento"], $spread: ["js"] } }));
	return { dir, configPath };
};

const inDir = async (dir, fn) =>
{
	const previous = process.cwd();
	process.chdir(dir);
	try
	{
		return await fn();
	}
	finally
	{
		process.chdir(previous);
	}
};

const captureErrors = async (fn) =>
{
	const lines = [];
	const original = console.error;
	console.error = (line) => lines.push(String(line));
	try
	{
		const result = await fn();
		return { result, lines };
	}
	finally
	{
		console.error = original;
	}
};

const LENTO = `
const FileChecker = require(${FILE_CHECKER});
class Lento extends FileChecker
{
	constructor(){ super("lento"); }
	validate(target)
	{
		const n = (target.path.match(/(\\d)/) ?? [])[1];
		if(n === undefined)
		{
			return;
		}
		const delay = (4 - Number(n)) * 15;
		return new Promise(resolve => setTimeout(() => resolve(new FileChecker.Message.Error(target.path)), delay));
	}
}
module.exports = Lento;
`;

test("keeps report order when async checkers resolve out of order", async () =>
{
	const { dir, configPath } = buildProject(LENTO);
	const command = new AgentPaco();

	const { result, lines } = await inDir(dir, () => captureErrors(() => command.run({ configPath })));

	assert.ok(result instanceof Message.Error);
	assert.match(result.text, /3 norm violation/);

	const reported = lines
		.filter(line => line.includes("failed checker"))
		.map(line => line.match(/“([^”]+)”/)[1]);
	assert.deepStrictEqual(reported, ["./1.js", "./2.js", "./3.js"]);
});

test("a throw inside validate still crashes the run", async () =>
{
	const { dir, configPath } = buildProject(`
const FileChecker = require(${FILE_CHECKER});
class Boom extends FileChecker
{
	constructor(){ super("lento"); }
	validate(){ throw new Error("boom"); }
}
module.exports = Boom;
`);

	await assert.rejects(inDir(dir, () => new AgentPaco().run({ configPath })), /boom/);
});

test("sync checkers are unaffected by the batching", async () =>
{
	const { dir, configPath } = buildProject(`
const FileChecker = require(${FILE_CHECKER});
class Sync extends FileChecker
{
	constructor(){ super("lento"); }
	validate(target)
	{
		if(!/\\d/.test(target.path))
		{
			return;
		}
		return new FileChecker.Message.Error("siempre llora");
	}
}
module.exports = Sync;
`);

	const settled = await inDir(dir, () => new AgentPaco().run({ configPath }));
	assert.match(settled.text, /3 norm violation/);
});
