const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Allman = require("#src/default-checkers/allman/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-allman-"));
const validate = (name, source) =>
{
	const file = path.join(dir, name);
	fs.writeFileSync(file, source);
	return new Allman().validate(new Target.File(`./${name}`, file, null));
};

test("passes an Allman formatted file", () =>
{
	const result = validate("ok.js", `function main()
{
	if (ok)
	{
		doIt();
	}
	else
	{
		giveUp();
	}
	try
	{
		maybe();
	}
	catch (err)
	{
		log(err);
	}
	finally
	{
		clean();
	}
	do
	{
		again();
	}
	while (more);
	return () =>
	{
		return 1;
	};
}
`);
	assert.equal(result, undefined);
});

test("detects an opening glued to the header line", () =>
{
	const err = validate("pegada.js", `function main() {
	return 1;
}
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 1: Allman wants the opening brace alone on its own line/);
});

test("detects else glued to the closing brace", () =>
{
	const err = validate("pegado-else.js", `function main()
{
	if (ok)
	{
		return 1;
	} else {
		return 2;
	}
}
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /“else” on the line after the closing brace/);
});

test("returns an Error message when the file doesn’t parse", () =>
{
	const err = validate("roto.js", `function main( {`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /syntax error/);
});

test("ignores files that aren’t plain js", () =>
{
	assert.equal(validate("nota.md", `# titulo
function main() {
	esto no es js
}
`), undefined);
});

test("a K&R file is a violation for allman", () =>
{
	const err = validate("estilo.js", `function main() {
	return 1;
}
`);
	assert.ok(err instanceof Message.Error);
});
