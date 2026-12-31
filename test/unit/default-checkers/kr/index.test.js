const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Kr = require("#src/default-checkers/kr/index.js");
const Target = require("#src/target/index.js");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "paco-kr-"));
const validate = (name, source) =>
{
	const file = path.join(dir, name);
	fs.writeFileSync(file, source);
	return new Kr().validate(new Target.File(`./${name}`, file, null));
};

test("passes a K&R formatted file", () =>
{
	const result = validate("ok.js", `function main() {
	if (ok) {
		doIt();
	} else {
		giveUp();
	}
	try {
		maybe();
	} catch (err) {
		log(err);
	} finally {
		clean();
	}
	do {
		again();
	} while (more);
	return () => {
		return 1;
	};
}
`);
	assert.equal(result, undefined);
});

test("detects an opening brace alone on its line", () =>
{
	const err = validate("allman.js", `function main()
{
	return 1;
}
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 2: opening brace alone on its line/);
});

test("detects a missing space before the brace", () =>
{
	const err = validate("tight.js", `function main() {
	if (ok){
		return 1;
	}
}
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 2: missing space before the opening brace/);
});

test("detects else taken away from the closing brace", () =>
{
	const err = validate("split-else.js", `function main() {
	if (ok) {
		return 1;
	}
	else {
		return 2;
	}
}
`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /line 5: K&R wants “\} else \{” on one line/);
});

test("returns an Error message when the file doesn’t parse", () =>
{
	const err = validate("roto.js", `function main( {`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /syntax error/);
});

test("ignores files that aren’t plain js", () =>
{
	assert.equal(validate("nota.md", `# titulos
{
	sin sentido
}
`), undefined);
});

test("strings and comments can’t fake a violation", () =>
{
	const result = validate("tramposa.js", `const t = \`
{
\`;
// {
const re = /{/;
function main() {
	return t + String(re);
}
`);
	assert.equal(result, undefined);
});
