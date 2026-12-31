/**
 * @file
 * @source ./src/target/index.js
 * @description Lazy objects handed to a checker’s validate method
 */

const fs = require("node:fs");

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
};

const TargetFolder = class extends Target {};

Target.File = TargetFile;
Target.Folder = TargetFolder;

module.exports = Target;
