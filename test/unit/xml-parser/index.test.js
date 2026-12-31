const { test } = require("node:test");
const assert = require("node:assert");
const Message = require("lapiz-cli/message");
const XmlParser = require("#src/xml-parser/index.js");

const parse = (text) => new XmlParser().parse(text);

test("parses a full config", () =>
{
	const cfg = parse(`
		<agent-paco>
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
		</agent-paco>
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
	assert.deepStrictEqual(parse(`<agent-paco><cwd/></agent-paco>`).import, []);
});

test("parses aliases declared at the root", () =>
{
	const cfg = parse(`<agent-paco><alias name="base" checkers="kr quotes:single" /><cwd/></agent-paco>`);
	assert.ok(!(cfg instanceof Message));
	assert.deepStrictEqual(cfg.alias.base, ["kr", "quotes:single"]);
});

test("flags malformed aliases", () =>
{
	assert.match(parse(`<agent-paco><alias checkers="kr"/><cwd/></agent-paco>`).text, /expects “name” and “checkers” attributes/);
	assert.match(parse(`<agent-paco><alias name="a" checkers="kr"/><alias name="a" checkers="ext"/><cwd/></agent-paco>`).text, /Duplicate alias “a”/);
	assert.match(parse(`<agent-paco><cwd><alias name="a" checkers="kr"/></cwd></agent-paco>`).text, /only allowed as a direct child/);
});

test("returns an Error message for a root tag other than paco", () =>
{
	const err = parse(`<config><cwd/></config>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /The root tag must be “agent-paco”/);
});

test("returns an Error message with the line for a mismatched closing tag", () =>
{
	const err = parse(`<agent-paco>\n<cwd>\n</src>\n</agent-paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Closing tag “src” does not match “cwd” at line 3/);
});

test("returns an Error message naming the element for unknown attributes", () =>
{
	const err = parse(`<agent-paco><cwd><src x="1"/></cwd></agent-paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Unknown attribute “x” in element “src”/);
});

test("returns an Error message when import lacks a single checkers attribute", () =>
{
	const err = parse(`<agent-paco><import checkers="a" extra="b"/><cwd/></agent-paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Element “import” expects a single “checkers” attribute/);
});

test("returns an Error message for duplicate sibling elements", () =>
{
	const err = parse(`<agent-paco><cwd><src/><src/></cwd></agent-paco>`);
	assert.ok(err instanceof Message.Error);
	assert.match(err.text, /Duplicate element “src” inside “cwd”/);
});
