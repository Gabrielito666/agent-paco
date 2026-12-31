/**
 * @file
 * @source ./src/default-checkers/max-lines/index.js
 * @description File checker that rejects files longer than a given line count
 */

/**
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 * @typedef {InstanceType<typeof FileChecker.Message>} AnyMessage
 */

const path = require("node:path");
const FileChecker = require("#src/file-checker/index.js");
const Target = require("#src/target/index.js");

const JS_EXTENSIONS = ["js", "mjs", "cjs"];

const MaxLines = class extends FileChecker
{
	constructor()
	{
		super("max-lines");
	}

	/**
	 * counts every line, blank and comment lines included, a long file is long
	 * @param {FileTarget} target
	 * @returns {void|AnyMessage}
	 */
	validate(target)
	{
		if(!JS_EXTENSIONS.includes(path.extname(target.path).slice(1)))
		{
			return;
		}

		const arg = (target.args ?? [])[0];
		const match = /^\d+$/.exec(arg ?? "");

		if(match === null)
		{
			return new FileChecker.Message.Error(`checker “max-lines” needs a number, got “${arg ?? "(none)"}”`);
		}

		const limit = Number(arg);
		const lines = target.text.split("\n");
		const count = target.text.endsWith("\n") ? lines.length - 1 : lines.length;

		if(count > limit)
		{
			return new FileChecker.Message.Error(`“${target.path}” has ${count} lines, max-lines:${limit} allows ${limit}`);
		}
	}
};

module.exports = MaxLines;
