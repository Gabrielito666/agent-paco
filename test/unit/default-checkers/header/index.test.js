const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Header = require("#src/default-checkers/header/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-header-"));
const validate = (source) =>
{
	const file = path.join(dir, "cosa.js");
	fs.writeFileSync(file, source);
	return new Header().validate(new Target.File("./cosa.js", file, null));
};

test("passes a file with the standard header", () =>
{
	assert.equal(validate(`/**\n * @file\n */\nconst a = 1;\n`), undefined);
});

test("flags a file without a leading comment", () =>
{
	const err = validate(`const a = 1;\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /doesn’t begin with a comment header/);
});

test("flags a header without @file", () =>
{
	const err = validate(`/**\n * algo\n */\nconst a = 1;\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /header is missing “@file”/);
});
