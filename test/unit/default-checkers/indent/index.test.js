const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Indent = require("#src/default-checkers/indent/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-indent-"));
const validate = (args, source) =>
{
	const file = path.join(dir, "cosa.js");
	fs.writeFileSync(file, source);
	return new Indent().validate(new Target.File("./cosa.js", file, args));
};

test("needs tab or a number of spaces as arg", () =>
{
	const err = validate(null, "const a = 1;\n");
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /needs the arg “tab” or “<N>s”/);
});

test("tab mode rejects space indentation", () =>
{
	const err = validate(["tab"], "function a()\n{\n\tif (x)\n\t{\n    return 1;\n\t}\n}\n");
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 5: indented with spaces/);
});

test("tab mode is happy with tabs", () =>
{
	assert.equal(validate(["tab"], "function a()\n{\n\treturn 1;\n}\n"), undefined);
});

test("three spaces mode flags foreign widths and tabs", () =>
{
	const err = validate(["3s"], "function a()\n{\n  return 1;\n}\n");
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 3: 2 spaces isn’t a multiple of 3/);

	const tabbed = validate(["3s"], "function a()\n{\n\treturn 1;\n}\n");
	assert.ok(tabbed instanceof Message.Error);
});

test("comment continuations align freely", () =>
{
	assert.equal(validate(["tab"], "/**\n * description alineada con un espacio\n */\nfunction a()\n{\n\treturn 1;\n}\n"), undefined);
});

test("whitespace-only lines are violations", () =>
{
	const err = validate(["tab"], "const a = 1;\n   \nconst b = 2;\n");
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 2: whitespace-only line/);
});
