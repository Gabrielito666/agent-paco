const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const LitoStyle = require("#src/default-checkers/lito-style/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-lito-"));
const validate = (name, source) =>
{
	const file = path.join(dir, name);
	fs.writeFileSync(file, source);
	return new LitoStyle().validate(new Target.File(`./${name}`, file, null));
};

test("passes the mixed style, Allman blocks and K&R objects", () =>
{
	const result = validate("ok.js", `const pig = {
	type: "pig",
	name: {
		first: "oink"
	}
};

const { first } = pig;

const bark = (loud) =>
{
	if (loud)
	{
		return {
			sound: "OINK"
		};
	}
	else
	{
		return { sound: "oink" };
	}
};
`);
	assert.equal(result, undefined);
});

test("flags a block brace glued to the header", () =>
{
	const err = validate("pegada.js", `const bark = () => {
	return 1;
};
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /block brace alone on its own line/);
});

test("flags an object brace taken to its own line", () =>
{
	const err = validate("suelta.js", `const pig =
{
	type: "pig"
};
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /object brace at the end of the previous line/);
});

test("flags else glued to the closing brace", () =>
{
	const err = validate("pegado-else.js", `if (ok)
{
	doIt();
} else {
	giveUp();
}
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /“else” on the line after the closing brace/);
});

test("tolerates compact blocks and objects born in a list", () =>
{
	const result = validate("compact.js", `class Vacio {}

const handlers = [
	{
		name: "uno"
	}
];

function check(ok)
{
	if (ok) { return 1; } else { return 2; }
	try { pito(); } catch (e) { log(e); } finally { limpi(); }
}

class Superish extends Base
{
	constructor()
	{
		super(
			"nombre",
			{ other_names: ["otro"] }
		);
	}
}
`);
	assert.equal(result, undefined);
});

test("a multi-line block still owes its brace its own line", () =>
{
	const err = validate("largo.js", `function check(ok) {
	if (ok) { return 1; } else { return 2; }
}
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /block brace alone on its own line/);
});

test("returns an Error message when the file doesn’t parse", () =>
{
	const err = validate("roto.js", `const pig = {`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /syntax error/);
});

test("ignores braces that aren’t code", () =>
{
	const result = validate("raro.js", `const t = \`
{
\`;
// {
const re = /{/;
const obj = {
	re,
	t
};
`);
	assert.equal(result, undefined);
});
