/**
 * @file
 * @source ./src/default-checkers/kr/index.js
 * @description Basic K&R brace style file checker
 */

/**
 * @import { Node } from "acorn"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 */

const path = require("node:path");
const FileChecker = require("#src/file-checker/index.js");
const Target = require("#src/target/index.js");

const JS_EXTENSIONS = ["js", "mjs", "cjs"];

const Kr = class extends FileChecker
{
	constructor()
	{
		super("kr");
	}

	/**
	 * jsx isn’t parsed, scope it away through the config if you use it
	 * @param {FileTarget} target
	 * @returns {void|FileChecker.Message}
	 */
	validate(target)
	{
		if(!JS_EXTENSIONS.includes(path.extname(target.path).slice(1)))
		{
			return;
		}

		/**@type {Node|undefined}*/
		let ast;

		try
		{
			ast = target.ast;
		}
		catch(err)
		{
			const reason = err instanceof Error ? err.message : String(err);
			return new FileChecker.Message.Error(`${target.path}: syntax error, ${reason}`);
		}

		const source = target.text;
		const lineStarts = this.#lineStarts(source);
		const lineOf = (/**@type {number}*/ pos) => this.#lineOf(lineStarts, pos);

		/**@type {string[]}*/
		const violations = [];

		this.#walk(ast, (node) =>
		{
			const body = node.body ?? node.block ?? node.consequent;

			if(body && !Array.isArray(body) && (body.type === "BlockStatement" || body.type === "ClassBody"))
			{
				const violation = this.#checkBrace(source, lineOf, body.start);
				if(violation !== "")
				{
					violations.push(`line ${lineOf(body.start)}: ${violation}`);
				}
			}

			if(node.type === "IfStatement" && node.alternate && node.consequent?.type === "BlockStatement")
			{
				const match = /\belse\b/.exec(source.slice(node.consequent.end));
				if(match)
				{
					const at = node.consequent.end + match.index;
					if(lineOf(at) !== lineOf(node.consequent.end))
					{
						violations.push(`line ${lineOf(at)}: K&R wants “} else {” on one line`);
					}
				}
			}

			if(node.type === "TryStatement" && node.block?.type === "BlockStatement")
			{
				const closing = node.handler ? node.handler.end : node.block.end;

				if(node.handler && lineOf(node.handler.start) !== lineOf(node.block.end))
				{
					violations.push(`line ${lineOf(node.handler.start)}: K&R wants “} catch {” on one line`);
				}
				if(node.finalizer)
				{
					const key = source.indexOf("finally", closing);
					if(key !== -1 && lineOf(key) !== lineOf(closing))
					{
						violations.push(`line ${lineOf(key)}: K&R wants “} finally {” on one line`);
					}
				}
			}

			if(node.type === "DoWhileStatement" && node.body?.type === "BlockStatement")
			{
				const key = source.indexOf("while", node.body.end);
				if(key !== -1 && lineOf(key) !== lineOf(node.body.end))
				{
					violations.push(`line ${lineOf(key)}: K&R wants “} while (condition);” on one line`);
				}
			}
		});

		if(violations.length > 0)
		{
			return new FileChecker.Message.Error(`${target.path}: ${violations.join("; ")}`);
		}
	}

	/**
	 * @param {string} source
	 * @param {(pos: number) => number} lineOf
	 * @param {number} brace
	 * @returns {string}
	 */
	#checkBrace(source, lineOf, brace)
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

	/**
	 * @param {string} source
	 * @returns {number[]}
	 */
	#lineStarts(source)
	{
		const starts = [0];
		for(let i = 0; i < source.length; i++)
		{
			if(source[i] === "\n")
			{
				starts.push(i + 1);
			}
		}
		return starts;
	}

	/**
	 * @param {number[]} lineStarts
	 * @param {number} pos
	 */
	#lineOf(lineStarts, pos)
	{
		let low = 0;
		let high = lineStarts.length - 1;

		while(low < high)
		{
			const mid = (low + high + 1) >> 1;
			if(lineStarts[mid] <= pos)
			{
				low = mid;
			}
			else
			{
				high = mid - 1;
			}
		}
		return low + 1;
	}

	/**
	 * @param {unknown} value
	 * @param {(node: Record<string, any>) => void} visit
	 */
	#walk(value, visit)
	{
		if(Array.isArray(value))
		{
			value.forEach(item => this.#walk(item, visit));
			return;
		}
		if(value === null || typeof value !== "object")
		{
			return;
		}

		const node = /**@type {Record<string, any>}*/ (value);
		if(typeof node.type === "string")
		{
			visit(node);
		}
		for(const key of Object.keys(node))
		{
			if(key !== "start" && key !== "end")
			{
				this.#walk(node[key], visit);
			}
		}
	}
};

module.exports = Kr;
