/**
 * @file
 * @source ./src/default-checkers/header/index.js
 * @description File checker that requires the standard @file comment header
 */

/**
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 * @typedef {InstanceType<typeof FileChecker.Message>} AnyMessage
 */

const path = require("node:path");
const FileChecker = require("#src/file-checker/index.js");
const Target = require("#src/target/index.js");

const JS_EXTENSIONS = ["js", "mjs", "cjs"];

const Header = class extends FileChecker
{
	constructor()
	{
		super("header");
	}

	/**
	 * the first thing in the file must be a comment block carrying @file
	 * @param {FileTarget} target
	 * @returns {void|AnyMessage}
	 */
	validate(target)
	{
		if(!JS_EXTENSIONS.includes(path.extname(target.path).slice(1)))
		{
			return;
		}

		const text = target.text.startsWith("#!") ? target.text.slice(target.text.indexOf("\n") + 1) : target.text;

		if(!text.trimStart().startsWith("/*"))
		{
			return new FileChecker.Message.Error(`“${target.path}” doesn’t begin with a comment header`);
		}

		const start = text.indexOf("/*");
		const end = text.indexOf("*/", start);

		if(end === -1)
		{
			return new FileChecker.Message.Error(`“${target.path}” has an unterminated header comment`);
		}

		if(!text.slice(start, end).includes("@file"))
		{
			return new FileChecker.Message.Error(`“${target.path}” header is missing “@file”`);
		}
	}
};

module.exports = Header;
