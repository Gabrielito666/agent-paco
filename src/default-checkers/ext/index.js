/**
 * @file
 * @source ./src/default-checkers/ext/index.js
 * @description File checker that rejects files whose extension is not in the configured list
 */

/**
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 */

const path = require("node:path");
const Message = require("lapiz-cli/message");
const FileChecker = require("#src/file-checker/index.js");
const Target = require("#src/target/index.js");

const Ext = class extends FileChecker
{
	constructor()
	{
		super("ext");
	}

	/**
	 * @param {FileTarget} target
	 * @returns {void|Message}
	 */
	validate(target)
	{
		const allowed = target.args;

		if(allowed === null || allowed.length === 0)
		{
			return new FileChecker.Message.Error("checker “ext” needs a list of extensions, ej: ext:js,jsx");
		}

		const ext = path.extname(target.path).slice(1);

		if(!allowed.includes(ext))
		{
			return new FileChecker.Message.Error(`“${target.path}” has extension “${ext === "" ? "(none)" : ext}”, allowed: ${allowed.join(", ")}`);
		}
	}
};

module.exports = Ext;
