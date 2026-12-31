const Message = require("lapiz-cli/message");
const Checker = require("#src/checker/index.js");

/**
 * @class
 * @abstract
 */
class InitChecker extends Checker
{
	/**@param {string} name*/
	constructor(name)
	{
		super(name, "folder");
	}
	/**
	 * @param {string} cwd
	 * @param {{ args?: string[] }} [opts]
	 * @returns {void|Message|Promise<void|Message>}
	 */
	validate(cwd, opts)
	{
		return super.validate(cwd, opts);
	}
}

module.exports = InitChecker;
