const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const List = require("#src/list/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-list-"));
const configPath = path.join(dir, "agent-paco.json");
fs.writeFileSync(configPath, JSON.stringify({
	alias: { base: ["quotes:single"] },
	cwd: { $checkers: ["$alias/base", "ext:js"], src: { $checkers: ["ext:js"] } }
}));

const captureLogs = (fn) =>
{
	const lines = [];
	const original = console.log;
	console.log = (line) => lines.push(String(line));
	try
	{
		return { result: fn(), lines };
	}
	finally
	{
		console.log = original;
	}
};

test("resolves the config like check does", () =>
{
	const command = new List();
	assert.equal(command.parseArgs(["--config", configPath]).configPath, configPath);
	assert.ok(command.parseArgs(["--config"]) instanceof Message.Error);
});

test("logs the loaded checkers with their usage, aliases expanded", () =>
{
	const { result, lines } = captureLogs(() => new List().run({ configPath }));
	assert.ok(result instanceof Message.Success);
	assert.match(result.text, /checker\(s\) loaded/);

	const extLine = lines.find(line => line.includes("ext (file)"));
	assert.ok(extLine);
	assert.match(extLine, /used by 2 node\(s\)/);

	const quotesLine = lines.find(line => line.includes("quotes (file)"));
	assert.ok(quotesLine);
	assert.match(quotesLine, /used by 1 node\(s\)/);

	const krLine = lines.find(line => line.includes("kr (file)"));
	assert.ok(krLine);
	assert.match(krLine, /not referenced/);
});
