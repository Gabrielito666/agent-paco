const { test } = require("node:test");
const assert = require("node:assert");
const Message = require("lapiz-cli/message");
const Ext = require("#src/default-checkers/ext/index.js");
const Target = require("#src/target/index.js");

const validate = (target) => new Ext().validate(target);

test("is registered as a file checker named ext", () =>
{
	const ext = new Ext();
	assert.equal(ext.name, "ext");
	assert.equal(ext.type, "file");
});

test("returns an Error message when no args were configured", () =>
{
	const err = validate(new Target.File("./a.js", "/abs/a.js", null));
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /needs a list of extensions/);
});

test("passes files whose extension is in the list", () =>
{
	assert.equal(validate(new Target.File("./a.jsx", "/abs/a.jsx", ["js", "jsx"])), undefined);
});

test("returns an Error message naming the file and its extension", () =>
{
	const err = validate(new Target.File("./a.tsx", "/abs/a.tsx", ["js", "jsx"]));
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /“\.\/a\.tsx” has extension “tsx”/);
});

test("files without extension are reported as none", () =>
{
	const err = validate(new Target.File("./Makefile", "/abs/Makefile", ["js"]));
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /extension “\(none\)”/);
});
