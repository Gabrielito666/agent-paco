const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const StrictEqual = require("#src/default-checkers/strict-equal/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-strict-"));
const validate = (source) =>
{
	const file = path.join(dir, "cosa.js");
	fs.writeFileSync(file, source);
	return new StrictEqual().validate(new Target.File("./cosa.js", file, null));
};

test("flags loose comparisons on their line", () =>
{
	const err = validate(`if (a == b) {}\nif (c != d) {}\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 1: “==” is loose, use “===”/);
	assert.match(err.text, /line 2: “!=” is loose, use “!==”/);
});

test("passes strict code", () =>
{
	assert.equal(validate(`if (a === b && c !== d) {}\n`), undefined);
});
