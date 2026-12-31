/**
 * @file
 * @source ./src/default-checkers/lito-style/index.js
 * @description gabrie-lito-style: Allman on logical blocks, K&R on object literals
 */

/**
 * @import { StyleContext } from "../../style-checker/index.js"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 */

const Target = require("#src/target/index.js");
const StyleChecker = require("#src/style-checker/index.js");

const LitoStyle = class extends StyleChecker
{
	constructor()
	{
		super("lito-style");
	}

	/**
	 * logical blocks wear Allman, objects wear K&R, continuations wear Allman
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
				if(!this.#isCompact(ctx, body) && !this.#braceAloneOnLine(ctx.source, body.start))
				{
					violations.push(`line ${ctx.lineOf(body.start)}: lito-style wants the block brace alone on its own line`);
				}
			}

			if(node.type === "ObjectExpression" || node.type === "ObjectPattern")
			{
				if(this.#braceAloneOnLine(ctx.source, node.start) && !this.#bornInAList(ctx.source, node.start))
				{
					violations.push(`line ${ctx.lineOf(node.start)}: lito-style wants the object brace at the end of the previous line`);
				}
			}

			if(node.type === "IfStatement" && node.alternate && node.consequent?.type === "BlockStatement")
			{
				const match = /\belse\b/.exec(ctx.source.slice(node.consequent.end));
				if(match)
				{
					const at = node.consequent.end + match.index;
					if(!this.#isCompact(ctx, node.consequent) && ctx.lineOf(at) === ctx.lineOf(node.consequent.end))
					{
						violations.push(`line ${ctx.lineOf(at)}: lito-style wants “else” on the line after the closing brace`);
					}
				}
			}

			if(node.type === "TryStatement" && node.block?.type === "BlockStatement")
			{
				const closing = node.handler ? node.handler.end : node.block.end;
				const lastBlock = node.handler ? node.handler.body : node.block;

				if(node.handler && !this.#isCompact(ctx, node.block) && ctx.lineOf(node.handler.start) === ctx.lineOf(node.block.end))
				{
					violations.push(`line ${ctx.lineOf(node.handler.start)}: lito-style wants “catch” on the line after the closing brace`);
				}
				if(node.finalizer)
				{
					const key = ctx.source.indexOf("finally", closing);
					if(key !== -1 && !this.#isCompact(ctx, lastBlock) && ctx.lineOf(key) === ctx.lineOf(closing))
					{
						violations.push(`line ${ctx.lineOf(key)}: lito-style wants “finally” on the line after the closing brace`);
					}
				}
			}

			if(node.type === "DoWhileStatement" && node.body?.type === "BlockStatement")
			{
				const key = ctx.source.indexOf("while", node.body.end);
				if(key !== -1 && !this.#isCompact(ctx, node.body) && ctx.lineOf(key) === ctx.lineOf(node.body.end))
				{
					violations.push(`line ${ctx.lineOf(key)}: lito-style wants “while” on the line after the closing brace`);
				}
			}
		});

		return violations;
	}

	/**
	 * @param {StyleContext} ctx
	 * @param {Record<string, any>} block
	 * @returns {boolean}
	 */
	#isCompact(ctx, block)
	{
		return ctx.lineOf(block.start) === ctx.lineOf(block.end - 1);
	}

	/**
	 * an object brace after a comma or bracket belongs to an argument or element list,
	 * which is not the orphaned declaration the rule hunts
	 * @param {string} source
	 * @param {number} brace
	 * @returns {boolean}
	 */
	#bornInAList(source, brace)
	{
		let i = brace - 1;
		while(i >= 0 && /\s/.test(source[i]))
		{
			i--;
		}
		return i >= 0 && (source[i] === "," || source[i] === "[");
	}

	/**
	 * @param {string} source
	 * @param {number} brace
	 * @returns {boolean}
	 */
	#braceAloneOnLine(source, brace)
	{
		let i = brace - 1;
		while(i >= 0 && /[ \t]/.test(source[i]))
		{
			i--;
		}
		return i < 0 || source[i] === "\n" || source[i] === "\r";
	}
};

module.exports = LitoStyle;
