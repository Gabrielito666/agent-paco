const Message = require("lapiz-cli/message");
const Checker = require("#src/checker/index.js");

/**
 * @class
 * @abstract
 */
class FileChecker extends Checker
{
	/**@param {string} name*/
	constructor(name)
	{
		super(name, "file");
	}
	/**
	 * @param {string} code
	 * @param {{ args?: string[] }} [opts]
	 * @returns {void|Message|Promise<void|Message>}
	 */
	validate(code, opts)
	{
		return super.validate(code, opts);
	}
}

module.exports = FileChecker;
