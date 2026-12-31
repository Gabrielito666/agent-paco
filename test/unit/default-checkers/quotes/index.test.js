const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Quotes = require("#src/default-checkers/quotes/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-quotes-"));
const validate = (args, source) =>
{
	const file = path.join(dir, "cosa.js");
	fs.writeFileSync(file, source);
	return new Quotes().validate(new Target.File("./cosa.js", file, args));
};

test("needs single or double as arg", () =>
{
	const err = validate(null, `const a = "x";`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /needs the arg “single” or “double”/);
});

test("flags strings using the non preferred quote", () =>
{
	const err = validate(["single"], `const a = "hola";`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 1: quoted with “"”, quotes:single wants “'”/);
});

test("allows the other quote when the content needs it", () =>
{
	assert.equal(validate(["single"], `const a = "don't";`), undefined);
	assert.equal(validate(["double"], `const b = 'dice "adios"';`), undefined);
});

test("double mode works the other way around", () =>
{
	assert.equal(validate(["double"], `const a = "hola";`), undefined);
	const err = validate(["double"], `const a = 'hola';`);
	assert.ok(err instanceof Message.Error);
});

test("templates and regexes are none of its business", () =>
{
	assert.equal(validate(["single"], "const a = `x`;\nconst r = /\"/;\n"), undefined);
});
