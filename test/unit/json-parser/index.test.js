const { test } = require("node:test");
const assert = require("node:assert");
const Message = require("lapiz-cli/message");
const JsonParser = require("#src/json-parser/index.js");

const parse = (text) => new JsonParser().parse(text);

test("parses a full config", () =>
{
	const cfg = parse(`{
		"import": ["./.paco-checkers/mi-checker.js", "$packages/mi-package"],
		"cwd": {
			"$checkers": ["var-names"],
			"$spread": ["js", "jsx"],
			"src": {
				"backend": {
					"$checkers": ["cjs", "class:singleton"],
					"util": { "$checkers": ["index"], "$omit": ["cjs"] }
				}
			},
			"views": { "*.jsx": { "$checkers": ["lex-press"] } }
		}
	}`);

	assert.ok(!(cfg instanceof Message));
	assert.deepStrictEqual(cfg.import, ["./.paco-checkers/mi-checker.js", "$packages/mi-package"]);
	assert.deepStrictEqual(cfg.cwd.$checkers, ["var-names"]);
	assert.deepStrictEqual(cfg.cwd.$spread, ["js", "jsx"]);
	assert.deepStrictEqual(cfg.cwd.src.backend.$checkers, ["cjs", "class:singleton"]);
	assert.deepStrictEqual(cfg.cwd.src.backend.util.$omit, ["cjs"]);
	assert.deepStrictEqual(cfg.cwd.views["*.jsx"].$checkers, ["lex-press"]);
});

test("normalizes a missing import to an empty array", () =>
{
	assert.deepStrictEqual(parse(`{"cwd": {}}`).import, []);
});

test("parses an alias section", () =>
{
	const cfg = parse(`{"alias": { "base": ["ext:js", "types"] }, "cwd": {}}`);
	assert.ok(!(cfg instanceof Message));
	assert.deepStrictEqual(cfg.alias.base, ["ext:js", "types"]);
});

test("rejects malformed aliases", () =>
{
	assert.match(parse(`{"alias": { "con:colon": ["a"] }, "cwd": {}}`).text, /alias name “con:colon” isn’t valid/);
	assert.match(parse(`{"alias": { "vacia": [] }, "cwd": {}}`).text, /alias “vacia” must hold a non empty list/);
	assert.match(parse(`{"alias": ["no", "objeto"], "cwd": {}}`).text, /must be an object of named checker lists/);
});

test("returns an Error message for malformed json", () =>
{
	const err = parse(`{"cwd":`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Invalid JSON/);
});

test("returns an Error message for unknown root keys", () =>
{
	const err = parse(`{"cwd": {}, "extra": {}}`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Unknown root key “extra”/);
});

test("returns an Error message naming the node for unknown meta keys", () =>
{
	const err = parse(`{"cwd": {"src": {"$foo": []}}}`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Unknown meta key “\$foo” in node “cwd\.src”/);
});

test("returns an Error message naming the path for non-object nodes", () =>
{
	const err = parse(`{"cwd": {"src": "hola"}}`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /The node “cwd\.src” must be an object/);
});

test("returns an Error message pointing at comma-joined checkers", () =>
{
	const err = parse(`{"cwd": {"src": {"$checkers": ["cjs, standart-algo"]}}}`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /“cwd\.src\.\$checkers\[0\]” must be a valid checker name/);
});
