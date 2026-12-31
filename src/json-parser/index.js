/**
 * @file
 * @source ./src/json-parser/index.js
 * @description Parses paco.json configuration text into a normalized PacoConfig
 */

/**
 * @import { ConfigNode, PacoConfig } from "../parser/index.js"
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

const Message = require("lapiz-cli/message");
const Parser = require("#src/parser/index.js");

/**@type {RegExp}*/
const CHECKER_NAME = /^[A-Za-z0-9_.*$/@:,-]+$/;

/**@type {RegExp}*/
const ALIAS_NAME = /^[A-Za-z0-9_-]+$/;

/**@type {RegExp}*/
const EXTENSION = /^[A-Za-z0-9]+$/;

const JsonParser = class extends Parser
{
	/**
	 * @param {string} text
	 * @returns {PacoConfig|MessageError}
	 */
	parse(text)
	{
		/**@type {unknown}*/
		let raw;

		try
		{
			raw = JSON.parse(text);
		}
		catch(err)
		{
			const reason = err instanceof Error ? err.message : String(err);
			return new Message.Error(`Invalid JSON: ${reason}`);
		}

		if(!this.#isPlainObject(raw))
		{
			return new Message.Error("The root of paco.json must be an object");
		}

		for(const key of Object.keys(raw))
		{
			if(key !== "import" && key !== "cwd" && key !== "alias")
			{
				return new Message.Error(`Unknown root key “${key}”, expected “import”, “alias” or “cwd”`);
			}
		}

		if(raw.import !== undefined)
		{
			const err = this.#validateStringArray(raw.import, "import", CHECKER_NAME, "import path");
			if(err)
			{
				return err;
			}
		}

		if(raw.alias !== undefined)
		{
			const err = this.#validateAlias(raw.alias);
			if(err)
			{
				return err;
			}
		}

		if(!this.#isPlainObject(raw.cwd))
		{
			return new Message.Error("The “cwd” node must be an object");
		}

		const nodeError = this.#validateNode(raw.cwd, "cwd");
		if(nodeError)
		{
			return nodeError;
		}

		return {
			import: /**@type {string[]}*/ (raw.import ?? []),
			alias: /**@type {Record<string, string[]>}*/ (raw.alias ?? {}),
			cwd: /**@type {ConfigNode}*/ (raw.cwd)
		};
	}

	/**
	 * @param {unknown} alias
	 * @returns {void|MessageError}
	 */
	#validateAlias(alias)
	{
		if(!this.#isPlainObject(alias))
		{
			return new Message.Error("“alias” must be an object of named checker lists");
		}

		for(const [name, list] of Object.entries(alias))
		{
			if(!ALIAS_NAME.test(name))
			{
				return new Message.Error(`alias name “${name}” isn’t valid, use letters, numbers, “-” or “_”`);
			}
			if(!Array.isArray(list) || list.length === 0)
			{
				return new Message.Error(`alias “${name}” must hold a non empty list of checker references`);
			}

			const err = this.#validateStringArray(list, `alias.${name}`, CHECKER_NAME, "checker reference");
			if(err)
			{
				return err;
			}
		}
	}

	/**
	 * @param {Record<string, unknown>} node
	 * @param {string} path
	 * @returns {void|MessageError}
	 */
	#validateNode(node, path)
	{
		for(const [key, value] of Object.entries(node))
		{
			if(key === "$checkers" || key === "$omit")
			{
				const err = this.#validateStringArray(value, `${path}.${key}`, CHECKER_NAME, "checker name");
				if(err)
				{
					return err;
				}
				continue;
			}
			if(key === "$spread")
			{
				const err = this.#validateStringArray(value, `${path}.${key}`, EXTENSION, "file extension");
				if(err)
				{
					return err;
				}
				continue;
			}
			if(key.startsWith("$"))
			{
				return new Message.Error(`Unknown meta key “${key}” in node “${path}”`);
			}
			if(!this.#isPlainObject(value))
			{
				return new Message.Error(`The node “${path}.${key}” must be an object`);
			}
			const err = this.#validateNode(value, `${path}.${key}`);
			if(err)
			{
				return err;
			}
		}
	}

	/**
	 * @param {unknown} value
	 * @param {string} path
	 * @param {RegExp} pattern
	 * @param {string} what
	 * @returns {void|MessageError}
	 */
	#validateStringArray(value, path, pattern, what)
	{
		if(!Array.isArray(value))
		{
			return new Message.Error(`“${path}” must be an array of strings`);
		}
		for(const [i, item] of value.entries())
		{
			if(typeof item !== "string" || !pattern.test(item))
			{
				return new Message.Error(`“${path}[${i}]” must be a valid ${what}`);
			}
		}
	}

	/**
	 * @param {unknown} value
	 * @returns {value is Record<string, unknown>}
	 */
	#isPlainObject(value)
	{
		return typeof value === "object" && value !== null && !Array.isArray(value);
	}
};

module.exports = JsonParser;
