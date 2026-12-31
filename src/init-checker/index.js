/**
 * @typedef {InstanceType<typeof Target.Folder>} FolderTarget
 */

const Message = require("lapiz-cli/message");
const Checker = require("#src/checker/index.js");
const Target = require("#src/target/index.js");

/**
 * @class
 * @abstract
 * @extends {Checker<FolderTarget>}
 */
class InitChecker extends Checker
{
	/**@param {string} name*/
	constructor(name)
	{
		super(name, "folder");
	}
	/**
	 * @param {FolderTarget} target
	 * @returns {void|Message|Promise<void|Message>}
	 */
	validate(target)
	{
		return super.validate(target);
	}
}

module.exports = InitChecker;
