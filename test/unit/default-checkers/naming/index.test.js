const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Naming = require("#src/default-checkers/naming/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-naming-"));
const validate = (args, source) =>
{
	const file = path.join(dir, "cosa.js");
	fs.writeFileSync(file, source);
	return new Naming().validate(new Target.File("./cosa.js", file, args));
};

const CAMEL_OK = `const MAX_LINES = 5;
const JsonParser = require("./x.js");
const Pig = class Pig {
	#oink = 1;
	static Message = "msg";
	run(_opts) {
		return this.sound.toLowerCase();
	}
};
function makeThing(a) {
	return new Thing(a);
}
const MakePig = () =>
{
	return new Pig();
};
const obj = {
	niceKey: 1,
	get thing() {
		return 1;
	}
};
console.log(obj.niceKey, Message.Error);
const M = FileChecker.Message.Error;
`;

test("needs camel or snake as arg", () =>
{
	const err = validate(null, CAMEL_OK);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /needs the arg “camel” or “snake”/);
});

test("camel mode passes the whole idiom kitchen sink", () =>
{
	assert.equal(validate(["camel"], CAMEL_OK), undefined);
});

test("flags variables in the wrong style", () =>
{
	const err = validate(["camel"], `const my_var = 1;\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 1: “my_var” isn’t camelCase/);
});

test("UPPER_SNAKE is a module scope privilege", () =>
{
	const err = validate(["camel"], `function f() {\n\tconst MAX = 1;\n}\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /“MAX” is UPPER_SNAKE, only allowed at module scope/);
});

test("classes must be PascalCase", () =>
{
	const err = validate(["camel"], `class pig {}\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /“pig” isn’t PascalCase/);
});

test("PascalCase demands a factory that returns new", () =>
{
	const err = validate(["camel"], `function wrap() {\n\tconst Cosita = () => 4;\n\treturn Cosita;\n}\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /reserved for classes, factories and requires/);
});

test("PascalCase functions must actually produce", () =>
{
	const err = validate(["camel"], `function MakeNothing() {\n\treturn 4;\n}\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /never returns a new instance/);
});

test("object keys and member access are contracts, off by default", () =>
{
	assert.equal(validate(["camel"], `const o = {\n\tBad_Key: 1\n};\nconst v = obj.bad_key;\n`), undefined);

	const keys = validate(["camel", "literals"], `const o = {\n\tBad_Key: 1\n};\n`);
	assert.ok(keys instanceof Message.Error);
	assert.match(keys.text, /“Bad_Key” isn’t camelCase/);

	const member = validate(["camel", "members"], `const v = obj.bad_key;\n`);
	assert.ok(member instanceof Message.Error);
	assert.match(member.text, /“bad_key” isn’t camelCase/);

	const statics = validate(["camel", "members"], `const e = Message.Error;\nconst c = Message.MAX_LEN;\n`);
	assert.equal(statics, undefined);
});

test("domains toggle with deltas and reject unknown ones", () =>
{
	assert.equal(validate(["camel", "-vars"], `const my_var = 1;\n`), undefined);

	const err = validate(["camel", "telepatia"], `const a = 1;\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /doesn’t know the domain “telepatia”/);
});

test("parameters follow the style, in every kind of function", () =>
{
	const declaration = validate(["camel"], `function f(Snake_Name) {}\n`);
	assert.ok(declaration instanceof Message.Error);
	assert.match(declaration.text, /“Snake_Name” isn’t camelCase/);

	const arrow = validate(["camel"], `const f = (Pascal_Name) => Pascal_Name;\n`);
	assert.ok(arrow instanceof Message.Error);
});

test("snake mode turns the mirror around", () =>
{
	assert.equal(validate(["snake"], `const mi_var = 1;\nconst obj = {\n\tclave_ok: 1\n};\nconsole.log(obj.clave_ok);\n`), undefined);

	const err = validate(["snake"], `const readFile = () => {};\n`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /isn’t snake_case/);
});
