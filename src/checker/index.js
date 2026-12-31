/**
 * @file
 * @source ./src/checker/index.js
 * @description Abstract base class every checker extends, holding its name and kind
 */

const Message = require("lapiz-cli/message");

/**
 * @template [T=Record<string, any>]
 * @class
 * @abstract
 */
class Checker
{
	static Message = Message; 
	/**@type {string}*/
	#name;
	/**@type {"file"|"folder"}*/
	#type;

	/**
	 * @param {string} name
	 * @param {"file"|"folder"} type
	 */
	constructor(name, type)
	{
		if(name.includes(":"))
		{
			/* programmer error, the colon is reserved for config arguments; deliberately not recoverable */
			throw new Error(`The checker name “${name}” must not contain “:”`);
		}
		this.#name = name;	
		this.#type = type;
	}
	/**@returns {string}*/
	get name()
	{
		return this.#name;
	}
	/**@returns {"file"|"folder"}*/
	get type()
	{
		return this.#type;
	}
	/**
	 * @param {T} target
	 * @returns {void|Message|Promise<void|Message>}
	 */
	validate(target)
	{
		throw new Error(`The checker named “${this.#name}” has not yet been implemented`);
	}
}

module.exports = Checker;
