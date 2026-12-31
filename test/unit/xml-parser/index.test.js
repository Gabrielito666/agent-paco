const { test } = require("node:test");
const assert = require("node:assert");
const Message = require("lapiz-cli/message");
const XmlParser = require("#src/xml-parser/index.js");

const parse = (text) => new XmlParser().parse(text);

test("parses a full config", () =>
{
	const cfg = parse(`
		<paco>
		<!-- suites remotas y locales -->
		<import checkers='./.paco-checkers/*.js $packages/mi-package' />
		<cwd checkers="var-names" spread="js jsx">
			<src>
				<backend checkers="cjs class:singleton">
					<util checkers="index" omit="cjs" />
				</backend>
			</src>
			<views>
				<other-page>
					<*.jsx checkers="lex-press"/>
				</other-page>
			</views>
		</cwd>
		</paco>
	`);

	assert.ok(!(cfg instanceof Message));
	assert.deepStrictEqual(cfg.import, ["./.paco-checkers/*.js", "$packages/mi-package"]);
	assert.deepStrictEqual(cfg.cwd.$checkers, ["var-names"]);
	assert.deepStrictEqual(cfg.cwd.$spread, ["js", "jsx"]);
	assert.deepStrictEqual(cfg.cwd.src.backend.$checkers, ["cjs", "class:singleton"]);
	assert.deepStrictEqual(cfg.cwd.src.backend.util.$omit, ["cjs"]);
	assert.deepStrictEqual(cfg.cwd.views["other-page"]["*.jsx"].$checkers, ["lex-press"]);
});

test("normalizes a missing import to an empty array", () =>
{
	assert.deepStrictEqual(parse(`<paco><cwd/></paco>`).import, []);
});

test("returns an Error message for a root tag other than paco", () =>
{
	const err = parse(`<config><cwd/></config>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /The root tag must be “paco”/);
});

test("returns an Error message with the line for a mismatched closing tag", () =>
{
	const err = parse(`<paco>\n<cwd>\n</src>\n</paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Closing tag “src” does not match “cwd” at line 3/);
});

test("returns an Error message naming the element for unknown attributes", () =>
{
	const err = parse(`<paco><cwd><src x="1"/></cwd></paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Unknown attribute “x” in element “src”/);
});

test("returns an Error message when import lacks a single checkers attribute", () =>
{
	const err = parse(`<paco><import checkers="a" extra="b"/><cwd/></paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Element “import” expects a single “checkers” attribute/);
});

test("returns an Error message for duplicate sibling elements", () =>
{
	const err = parse(`<paco><cwd><src/><src/></cwd></paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Duplicate element “src” inside “cwd”/);
});
