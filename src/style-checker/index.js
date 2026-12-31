/**
 * @file
 * @source ./src/style-checker/index.js
 * @description Base class for AST based checkers: parse guard, node walk and line lookup
 */

/**
 * @import { Node } from "acorn"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 * @typedef {InstanceType<typeof FileChecker.Message>} AnyMessage
 */

const path = require("node:path");
const FileChecker = require("#src/file-checker/index.js");
const Target = require("#src/target/index.js");

/**
 * @typedef {{
 * 	source: string,
 * 	ast: Node,
 * 	lineOf: (pos: number) => number,
 * 	walk: (visit: (node: Record<string, any>, parents: Record<string, any>[]) => void) => void
 * }} StyleContext
 */

const JS_EXTENSIONS = ["js", "mjs", "cjs"];

const StyleChecker = class extends FileChecker
{
	/**
	 * @param {FileTarget} target
	 * @returns {void|AnyMessage}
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
		const parsed = /**@type {Node}*/ (ast);

		/**@type {StyleContext}*/
		const ctx = {
			source,
			ast: parsed,
			lineOf: (pos) => this.#lineOf(lineStarts, pos),
			walk: (visit) => this.#walk(parsed, visit)
		};

		const result = this.check(target, ctx);
		if(result instanceof FileChecker.Message)
		{
			return result;
		}
		if(result.length > 0)
		{
			return new FileChecker.Message.Error(`${target.path}: ${result.join("; ")}`);
		}
	}

	/**
	 * @param {FileTarget} target
	 * @param {StyleContext} ctx
	 * @returns {string[]|AnyMessage}
	 */
	check(target, ctx)
	{
		throw new Error(`checker “${this.name}” has no check implemented`);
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
	 * @param {(node: Record<string, any>, parents: Record<string, any>[]) => void} visit
	 * @param {Record<string, any>[]} [parents]
	 */
	#walk(value, visit, parents = [])
	{
		if(Array.isArray(value))
		{
			value.forEach(item => this.#walk(item, visit, parents));
			return;
		}
		if(value === null || typeof value !== "object")
		{
			return;
		}

		const node = /**@type {Record<string, any>}*/ (value);

		if(typeof node.type !== "string")
		{
			for(const key of Object.keys(node))
			{
				if(key !== "start" && key !== "end")
				{
					this.#walk(node[key], visit, parents);
				}
			}
			return;
		}

		visit(node, parents);

		const down = [...parents, node];
		for(const key of Object.keys(node))
		{
			if(key !== "start" && key !== "end")
			{
				this.#walk(node[key], visit, down);
			}
		}
	}
};

module.exports = StyleChecker;
