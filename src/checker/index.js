const Message = require("lapiz-cli/message");

/**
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
	 * @param {string} input
	 * @param {{ args?: string[] }} [opts]
	 * @returns {void|Message|Promise<void|Message>}
	 */
	validate(input, opts)
	{
		throw new Error(`The checker named “${this.#name}” has not yet been implemented`);
	}
}

module.exports = Checker;
