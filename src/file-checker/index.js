/**
 * @file
 * @source ./src/file-checker/index.js
 * @description Abstract base class for checkers that receive a file target
 */

/**
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 */

const Message = require("lapiz-cli/message");
const Checker = require("#src/checker/index.js");
const Target = require("#src/target/index.js");

/**
 * @class
 * @abstract
 * @extends {Checker<FileTarget>}
 */
class FileChecker extends Checker
{
	/**@param {string} name*/
	constructor(name)
	{
		super(name, "file");
	}
	/**
	 * @param {FileTarget} target
	 * @returns {void|Message|Promise<void|Message>}
	 */
	validate(target)
	{
		return super.validate(target);
	}
}

module.exports = FileChecker;
