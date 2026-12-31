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
	/**@type {Buffer|null}*/
	#buffer = null;
	/**@type {string|null}*/
	#text = null;
	/**@type {Node|null}*/
	#ast = null;

	/**
	 * read on first touch, the rest of the checkers reuse it
	 * @returns {Buffer}
	 */
	get buffer()
	{
		if(this.#buffer === null)
		{
			this.#buffer = fs.readFileSync(this.absolute);
		}
		return this.#buffer;
	}
	/**@returns {string}*/
	get text()
	{
		if(this.#text === null)
		{
			this.#text = this.buffer.toString();
		}
		return this.#text;
	}
	/**
	 * parses as module first because cjs top level return is valid on disk but not as ESM
	 * @throws {SyntaxError} when the file doesn’t parse at all, checkers are expected to catch it
	 * @returns {Node}
	 */
	get ast()
	{
		if(this.#ast === null)
		{
			try
			{
				this.#ast = acorn.parse(this.text, { ecmaVersion: "latest", sourceType: "module" });
			}
			catch(moduleErr)
			{
				try
				{
					this.#ast = acorn.parse(this.text, { ecmaVersion: "latest", sourceType: "script" });
				}
				catch
				{
					throw moduleErr;
				}
			}
		}
		return this.#ast;
	}
};

const TargetFolder = class extends Target {};

Target.File = TargetFile;
Target.Folder = TargetFolder;

module.exports = Target;
