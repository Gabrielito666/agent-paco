/**
 * @file
 * @source ./src/default-checkers/strict-equal/index.js
 * @description File checker that forbids the loose equality operators
 */

/**
 * @import { StyleContext } from "../../style-checker/index.js"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 */

const StyleChecker = require("#src/style-checker/index.js");
const Target = require("#src/target/index.js");

const LOOSE = ["==", "!="];

const StrictEqual = class extends StyleChecker
{
	constructor()
	{
		super("strict-equal");
	}

	/**
	 * @param {FileTarget} target
	 * @param {StyleContext} ctx
	 * @returns {string[]}
	 */
	check(target, ctx)
	{
		/**@type {string[]}*/
		const violations = [];

		ctx.walk((node) =>
		{
			if(node.type === "BinaryExpression" && LOOSE.includes(node.operator))
			{
				const strict = node.operator === "==" ? "===" : "!==";
				violations.push(`line ${ctx.lineOf(node.start)}: “${node.operator}” is loose, use “${strict}”`);
			}
		});

		return violations;
	}
};

module.exports = StrictEqual;
