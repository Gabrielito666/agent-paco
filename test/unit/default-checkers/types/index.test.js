const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Types = require("#src/default-checkers/types/index.js");

/* a tiny self contained project: the checker must find jsconfig.json from the file upward */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-types-"));
fs.writeFileSync(path.join(dir, "jsconfig.json"), JSON.stringify({
	compilerOptions: { checkJs: true, strict: true, allowJs: true },
	include: ["*.js"]
}));
fs.writeFileSync(path.join(dir, "malo.js"), `const uno = 1;\nif (uno === "a") {}\n`);
fs.writeFileSync(path.join(dir, "bueno.js"), `const dos = 1;\nif (dos === 1) {}\n`);
fs.writeFileSync(path.join(dir, "nota.md"), "fuera del programa\n");

const validate = (name) => new Types().validate(new Target("./" + name, path.join(dir, name), null));

const Target = require("#src/target/index.js").File;

test("reports the exact TS code and message of the editor", () =>
{
	const err = validate("malo.js");
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 2: TS\d+: /);
	assert.match(err.text, /unintentional|never be true/i);
});

test("passes type sound files", () =>
{
	assert.equal(validate("bueno.js"), undefined);
});

test("files outside the program are skipped, not invented", () =>
{
	assert.equal(validate("nota.md"), undefined);
});

test("reuses one program across files of the same run", () =>
{
	const checker = new Types();
	assert.ok(checker.validate(new Target("./malo.js", path.join(dir, "malo.js"), null)) instanceof Message.Error);
	assert.equal(checker.validate(new Target("./bueno.js", path.join(dir, "bueno.js"), null)), undefined);
});
