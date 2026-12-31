/**
 * @file
 * @source ./src/parser/index.js
 * @description Abstract base class for parsing paco configuration files into a normalized config object
 */

/**
 * @typedef {{
 * 	"$checkers"?: string[],
 * 	"$spread"?: string[],
 * 	"$omit"?: string[],
 * 	[name: string]: ConfigNode | string[] | undefined
 * }} ConfigNode
 */

/**
 * @typedef {{
 * 	import: string[],
 * 	alias?: Record<string, string[]>,
 * 	cwd: ConfigNode
 * }} PacoConfig
 */

/**
 * @class
 * @abstract
 */
/**
 * @import Message from "lapiz-cli/message"
 * @import { PacoConfig } from "../parser/index.js"
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

const Parser = class
{
	/**
	 * @param {string} text
	 * @returns {PacoConfig|MessageError}
	 */
	parse(text)
	{
		throw new Error("The parser has not yet been implemented");
	}
};

module.exports = Parser;
