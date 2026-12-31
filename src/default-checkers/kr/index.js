/**
 * @file
 * @source ./src/default-checkers/kr/index.js
 * @description Basic K&R brace style file checker
 */

/**
 * @import { StyleContext } from "../../style-checker/index.js"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 */

const Target = require("#src/target/index.js");
const StyleChecker = require("#src/style-checker/index.js");

const Kr = class extends StyleChecker
{
	constructor()
	{
		super("kr");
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
			const body = node.body ?? node.block ?? node.consequent;

			if(body && !Array.isArray(body) && (body.type === "BlockStatement" || body.type === "ClassBody"))
			{
				const violation = this.#checkBrace(ctx.source, body.start);
				if(violation !== "")
				{
					violations.push(`line ${ctx.lineOf(body.start)}: ${violation}`);
				}
			}

			if(node.type === "IfStatement" && node.alternate && node.consequent?.type === "BlockStatement")
			{
				const match = /\belse\b/.exec(ctx.source.slice(node.consequent.end));
				if(match)
				{
					const at = node.consequent.end + match.index;
					if(ctx.lineOf(at) !== ctx.lineOf(node.consequent.end))
					{
						violations.push(`line ${ctx.lineOf(at)}: K&R wants “} else {” on one line`);
					}
				}
			}

			if(node.type === "TryStatement" && node.block?.type === "BlockStatement")
			{
				const closing = node.handler ? node.handler.end : node.block.end;

				if(node.handler && ctx.lineOf(node.handler.start) !== ctx.lineOf(node.block.end))
				{
					violations.push(`line ${ctx.lineOf(node.handler.start)}: K&R wants “} catch {” on one line`);
				}
				if(node.finalizer)
				{
					const key = ctx.source.indexOf("finally", closing);
					if(key !== -1 && ctx.lineOf(key) !== ctx.lineOf(closing))
					{
						violations.push(`line ${ctx.lineOf(key)}: K&R wants “} finally {” on one line`);
					}
				}
			}

			if(node.type === "DoWhileStatement" && node.body?.type === "BlockStatement")
			{
				const key = ctx.source.indexOf("while", node.body.end);
				if(key !== -1 && ctx.lineOf(key) !== ctx.lineOf(node.body.end))
				{
					violations.push(`line ${ctx.lineOf(key)}: K&R wants “} while (condition);” on one line`);
				}
			}
		});

		return violations;
	}

	/**
	 * @param {string} source
	 * @param {number} brace
	 * @returns {string}
	 */
	#checkBrace(source, brace)
	{
		let i = brace - 1;
		while(i >= 0 && /[ \t]/.test(source[i]))
		{
			i--;
		}

		if(i >= 0 && (source[i] === "\n" || source[i] === "\r"))
		{
			return "opening brace alone on its line, K&R wants it at the end of the header line";
		}
		if(brace > 0 && i >= 0 && !/\s/.test(source[brace - 1]))
		{
			return "missing space before the opening brace";
		}
		return "";
	}
};

module.exports = Kr;
