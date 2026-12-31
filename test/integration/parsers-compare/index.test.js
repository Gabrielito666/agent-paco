const { test } = require("node:test");
const assert = require("node:assert");
const XmlParser = require("#src/xml-parser/index.js");
const JsonParser = require("#src/json-parser/index.js");

const xml = `
<agent-paco>
	<import checkers="./.paco-checkers/mi-checker.js ./.paco-checkers-2/*.js $packages/mi-package" />
	<alias name="base" checkers="quotes:single indent:tab" />
	<cwd checkers="var-names comillas-dobles $alias/base" spread="js mjs cjs jsx">
		<src>
			<backend checkers="cjs standart-algo">
				<core checkers="index class:singleton" />
				<commands checkers="list class" />
				<util checkers="index class" omit="standart-algo" />
			</backend>
			<frontend checkers="mjs">
				<components checkers="list function" />
				<hooks checkers="list function mi-checker" />
			</frontend>
		</src>
		<views>
			<layout.jsx checkers="lex-press" />
			<other-page>
				<*.jsx checkers="custom" />
			</other-page>
		</views>
	</cwd>
</agent-paco>
`;

const json = `{
	"import": ["./.paco-checkers/mi-checker.js", "./.paco-checkers-2/*.js", "$packages/mi-package"],
	"alias": { "base": ["quotes:single", "indent:tab"] },
	"cwd": {
		"$checkers": ["var-names", "comillas-dobles", "$alias/base"],
		"$spread": ["js", "mjs", "cjs", "jsx"],
		"src": {
			"backend": {
				"$checkers": ["cjs", "standart-algo"],
				"core": { "$checkers": ["index", "class:singleton"] },
				"commands": { "$checkers": ["list", "class"] },
				"util": { "$checkers": ["index", "class"], "$omit": ["standart-algo"] }
			},
			"frontend": {
				"$checkers": ["mjs"],
				"components": { "$checkers": ["list", "function"] },
				"hooks": { "$checkers": ["list", "function", "mi-checker"] }
			}
		},
		"views": {
			"layout.jsx": { "$checkers": ["lex-press"] },
			"other-page": { "*.jsx": { "$checkers": ["custom"] } }
		}
	}
}`;

test("both dialects produce the same config", () =>
{
	assert.deepStrictEqual(new XmlParser().parse(xml), new JsonParser().parse(json));
});
