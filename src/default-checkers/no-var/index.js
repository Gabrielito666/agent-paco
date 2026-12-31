/**
 * @file
 * @source ./src/default-checkers/no-var/index.js
 * @description File checker that forbids var declarations
 */

/**
 * @import { StyleContext } from "../../style-checker/index.js"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 */

const StyleChecker = require("#src/style-checker/index.js");
const Target = require("#src/target/index.js");

const NoVar = class extends StyleChecker
{
	constructor()
	{
		super("no-var");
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
			if(node.type === "VariableDeclaration" && node.kind === "var")
			{
				violations.push(`line ${ctx.lineOf(node.start)}: “var” declared, use “const” or “let”`);
			}
		});

		return violations;
	}
};

module.exports = NoVar;
