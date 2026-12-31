/**
 * @file
 * @source ./src/target/index.js
 * @description Lazy objects handed to a checker’s validate method
 */

/**
 * @import { Node } from "acorn"
 */

const fs = require("node:fs");
const acorn = require("acorn");
const crypto = require("node:crypto");

/**@type {Map<string, { buffer: Buffer, text: string|null, ast: Node|null, stamp: string }>}*/
const CONTENT_CACHE = new Map();

const Target = class
{
	/**@type {string}*/
	#path;
	/**@type {string}*/
	#absolute;
	/**@type {string[]|null}*/
	#args;

	/**
	 * @param {string} path relative form used in messages, “./src/x.js”
	 * @param {string} absolute
	 * @param {string[]|null} args
	 */
	constructor(path, absolute, args)
	{
		this.#path = path;
		this.#absolute = absolute;
		this.#args = args;
	}

	/**@returns {string}*/
	get path()
	{
		return this.#path;
	}
	/**@returns {string}*/
	get absolute()
	{
		return this.#absolute;
	}
	/**@returns {string[]|null}*/
	get args()
	{
		return this.#args;
	}
};

const TargetFile = class extends Target
{
	/**
	 * shared across instances so a file is read and parsed once per run even when
	 * many checkers ask for it; the content hash validates cheaply because timestamps
	 * are too coarse in some filesystems to notice rapid rewrites
	 */
	#entry()
	{
		const buffer = fs.readFileSync(this.absolute);
		const stamp = crypto.hash("sha256", buffer, "hex");

		let entry = CONTENT_CACHE.get(this.absolute);
		if(entry === undefined || entry.stamp !== stamp)
		{
			entry = { buffer, text: null, ast: null, stamp };
			CONTENT_CACHE.set(this.absolute, entry);
		}

		return entry;
	}

	/**@returns {Buffer}*/
	get buffer()
	{
		return this.#entry().buffer;
	}

	/**@returns {string}*/
	get text()
	{
		const entry = this.#entry();
		if(entry.text === null)
		{
			entry.text = entry.buffer.toString();
		}
		return entry.text;
	}

	/**
	 * parses as module first because cjs top level return is valid on disk but not as ESM
	 * @throws {SyntaxError} when the file doesn’t parse at all, checkers are expected to catch it
	 * @returns {Node}
	 */
	get ast()
	{
		const entry = this.#entry();
		if(entry.ast !== null)
		{
			return entry.ast;
		}

		try
		{
			entry.ast = acorn.parse(this.text, { ecmaVersion: "latest", sourceType: "module" });
		}
		catch(moduleErr)
		{
			try
			{
				entry.ast = acorn.parse(this.text, { ecmaVersion: "latest", sourceType: "script" });
			}
			catch
			{
				throw moduleErr;
			}
		}

		return entry.ast;
	}
};

const TargetFolder = class extends Target
{};

Target.File = TargetFile;
Target.Folder = TargetFolder;

module.exports = Target;
