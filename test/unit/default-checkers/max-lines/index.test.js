const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const MaxLines = require("#src/default-checkers/max-lines/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-maxlines-"));
const validate = (args, source, name = "cosa.js") =>
{
	const file = path.join(dir, name);
	fs.writeFileSync(file, source);
	return new MaxLines().validate(new Target.File(`./${name}`, file, args));
};

test("needs a number as arg", () =>
{
	const err = validate(null, "const a = 1;\n");
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /needs a number, got “\(none\)”/);

	assert.ok(validate(["muchas"], "const a = 1;\n") instanceof Message.Error);
});

test("passes files at or under the limit", () =>
{
	assert.equal(validate(["3"], "a\nb\nc\n"), undefined);
	assert.equal(validate(["2"], "a\nb"), undefined);
});

test("flags files over the limit counting lines without the trailing newline", () =>
{
	const err = validate(["2"], "a\nb\nc\n");
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /has 3 lines, max-lines:2 allows 2/);
});

test("ignores files that aren’t plain js", () =>
{
	assert.equal(validate(["1"], "mucho\ntexto\n", "nota.md"), undefined);
});
