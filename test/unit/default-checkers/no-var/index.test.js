const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const NoVar = require("#src/default-checkers/no-var/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-novar-"));
const validate = (source) =>
{
	const file = path.join(dir, "cosa.js");
	fs.writeFileSync(file, source);
	return new NoVar().validate(new Target.File("./cosa.js", file, null));
};

test("flags var declarations", () =>
{
	const err = validate(`var a = 1;\nlet b = 2;\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 1: “var” declared, use “const” or “let”/);
});

test("passes modern declarations", () =>
{
	assert.equal(validate(`const a = 1;\nlet b = 2;\n`), undefined);
});
