/**
 * @file
 * @source ./src/default-checkers/quotes/index.js
 * @description File checker that demands consistent string quotes
 */

/**
 * @import { StyleContext } from "../../style-checker/index.js"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 * @typedef {InstanceType<typeof StyleChecker.Message>} AnyMessage
 */

const StyleChecker = require("#src/style-checker/index.js");
const Target = require("#src/target/index.js");

const Quotes = class extends StyleChecker
{
	constructor()
	{
		super("quotes");
	}

	/**
	 * the alternative quote is only allowed when the string actually contains the preferred one
	 * @param {FileTarget} target
	 * @param {StyleContext} ctx
	 * @returns {string[]|AnyMessage}
	 */
	check(target, ctx)
	{
		const mode = (target.args ?? [])[0];

		if(mode !== "single" && mode !== "double")
		{
			return new StyleChecker.Message.Error(`checker “quotes” needs the arg “single” or “double”, got “${mode ?? "(none)"}”`);
		}

		const preferred = mode === "single" ? "'" : "\"";
		const other = mode === "single" ? "\"" : "'";

		/**@type {string[]}*/
		const violations = [];

		ctx.walk((node) =>
		{
			if(node.type !== "Literal" || typeof node.value !== "string")
			{
				return;
			}

			const raw = ctx.source.slice(node.start, node.end);

			if(raw[0] !== preferred && !node.value.includes(preferred))
			{
				violations.push(`line ${ctx.lineOf(node.start)}: quoted with “${other}”, quotes:${mode} wants “${preferred}”`);
			}
		});

		return violations;
	}
};

module.exports = Quotes;
