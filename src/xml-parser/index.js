/**
 * @file
 * @source ./src/xml-parser/index.js
 * @description Parses paco.xml configuration text into a normalized PacoConfig
 */

/**
 * @import { PacoConfig } from "../parser/index.js"
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

const Message = require("lapiz-cli/message");
const Parser = require("#src/parser/index.js");
const JsonParser = require("#src/json-parser/index.js");

/**
 * @typedef {{
 * 	name: string,
 * 	attrs: Record<string, string>,
 * 	children: XmlElement[]
 * }} XmlElement
 */

const META_ATTRS = ["checkers", "spread", "omit"];

/* internal control flow of the tokenizer, parse() converts it into a Message.Error */
class SyntaxIssue extends Error
{}

const XmlParser = class extends Parser
{
	/**
	 * @param {string} text
	 * @returns {PacoConfig|MessageError}
	 */
	parse(text)
	{
		/**@type {XmlElement}*/
		let root;

		try
		{
			root = this.#parseDocument(text);
		}
		catch(err)
		{
			if(err instanceof SyntaxIssue)
			{
				return new Message.Error(err.message);
			}
			throw err;
		}

		if(root.name !== "agent-paco")
		{
			return new Message.Error(`The root tag must be “agent-paco”, found “${root.name}”`);
		}

		/**@type {{ import: string[], alias: Record<string, string[]>, cwd?: Record<string, unknown> }}*/
		const config = { import: [], alias: {} };

		for(const child of root.children)
		{
			if(child.name === "alias")
			{
				const aliasError = this.#toAlias(child, config.alias);
				if(aliasError)
				{
					return aliasError;
				}
				continue;
			}
			if(child.name === "import")
			{
				if(config.import.length > 0)
				{
					return new Message.Error("Duplicate “import” element");
				}
				const list = this.#importList(child);
				if(list instanceof Message)
				{
					return list;
				}
				config.import = list;
				continue;
			}
			if(child.name === "cwd")
			{
				if(config.cwd !== undefined)
				{
					return new Message.Error("Duplicate “cwd” element");
				}
				config.cwd = {};
				const node = this.#toNode(child, config.cwd);
				if(node instanceof Message)
				{
					return node;
				}
				continue;
			}
			return new Message.Error(`Unknown element “${child.name}”, expected “import”, “alias” or “cwd”`);
		}

		if(config.cwd === undefined)
		{
			return new Message.Error("Missing “cwd” element");
		}

		return new JsonParser().parse(JSON.stringify(config));
	}

	/**
	 * @param {XmlElement} element
	 * @returns {string[]|MessageError}
	 */
	#importList(element)
	{
		if(element.children.length > 0)
		{
			return new Message.Error("Element “import” must be self-closed");
		}
		const keys = Object.keys(element.attrs);
		if(keys.length !== 1 || keys[0] !== "checkers")
		{
			return new Message.Error("Element “import” expects a single “checkers” attribute");
		}
		return this.#splitList(element.attrs.checkers);
	}

	/**
	 * Fills target with the meta attrs and children of element
	 * @param {XmlElement} element
	 * @param {Record<string, unknown>} target
	 * @returns {void|MessageError}
	 */
	#toNode(element, target)
	{
		for(const attr of Object.keys(element.attrs))
		{
			if(!META_ATTRS.includes(attr))
			{
				return new Message.Error(`Unknown attribute “${attr}” in element “${element.name}”`);
			}
			target[`$${attr}`] = this.#splitList(element.attrs[attr]);
		}

		for(const child of element.children)
		{
			if(child.name === "import" || child.name === "alias")
			{
				return new Message.Error(`Element “${child.name}” is only allowed as a direct child of “agent-paco”`);
			}
			if(Object.prototype.hasOwnProperty.call(target, child.name))
			{
				return new Message.Error(`Duplicate element “${child.name}” inside “${element.name}”`);
			}
			target[child.name] = {};
			const err = this.#toNode(child, /**@type {Record<string, unknown>}*/ (target[child.name]));
			if(err)
			{
				return err;
			}
		}
	}

	/**
	 * @param {XmlElement} element
	 * @param {Record<string, string[]>} target
	 * @returns {void|MessageError}
	 */
	#toAlias(element, target)
	{
		if(element.children.length > 0)
		{
			return new Message.Error("Element “alias” must be self-closed");
		}

		const name = element.attrs.name;
		const list = element.attrs.checkers;

		if(name === undefined || list === undefined)
		{
			return new Message.Error("Element “alias” expects “name” and “checkers” attributes");
		}
		if(Object.prototype.hasOwnProperty.call(target, name))
		{
			return new Message.Error(`Duplicate alias “${name}”`);
		}

		target[name] = this.#splitList(list);
	}

	/**
	 * @param {string} value
	 * @returns {string[]}
	 */
	#splitList(value)
	{
		return value.trim().split(/\s+/).filter(Boolean);
	}

	/**
	 * @param {string} text
	 * @returns {XmlElement}
	 */
	#parseDocument(text)
	{
		const { element, next } = this.#parseElement(text, this.#skipSpace(text, 0));
		const end = this.#skipSpace(text, next);

		if(end !== text.length)
		{
			throw new SyntaxIssue(`Unexpected content at line ${this.#lineAt(text, end)}`);
		}

		return element;
	}

	/**
	 * @param {string} text
	 * @param {number} i
	 * @returns {{ element: XmlElement, next: number }}
	 */
	#parseElement(text, i)
	{
		if(text[i] !== "<")
		{
			throw new SyntaxIssue(`Expected “<” at line ${this.#lineAt(text, i)}`);
		}

		const open = i + 1;
		i = open;
		let name = "";
		while(i < text.length && !/[\s/>]/.test(text[i]))
		{
			name += text[i++];
		}
		if(name === "")
		{
			throw new SyntaxIssue(`Empty tag name at line ${this.#lineAt(text, open)}`);
		}

		/**@type {Record<string, string>}*/
		const attrs = {};

		i = this.#skipSpace(text, i);

		while(text[i] !== undefined && text[i] !== ">")
		{
			if(text[i] === "/")
			{
				if(text[i + 1] !== ">")
				{
					throw new SyntaxIssue(`Malformed tag “${name}” at line ${this.#lineAt(text, open)}`);
				}
				return { element: { name, attrs, children: [] }, next: i + 2 };
			}
			const attr = this.#parseAttr(text, i);
			if(Object.prototype.hasOwnProperty.call(attrs, attr.name))
			{
				throw new SyntaxIssue(`Duplicate attribute “${attr.name}” in element “${name}”`);
			}
			attrs[attr.name] = attr.value;
			i = this.#skipSpace(text, attr.next);
		}

		if(text[i] !== ">")
		{
			throw new SyntaxIssue(`Unterminated tag “${name}” at line ${this.#lineAt(text, open)}`);
		}
		i++;

		/**@type {XmlElement[]}*/
		const children = [];

		for(;;)
		{
			i = this.#skipSpace(text, i);

			if(text.startsWith("</", i))
			{
				const close = text.indexOf(">", i);
				const closing = close === -1 ? "" : text.slice(i + 2, close).trim();
				if(closing !== name)
				{
					throw new SyntaxIssue(`Closing tag “${closing}” does not match “${name}” at line ${this.#lineAt(text, i)}`);
				}
				return { element: { name, attrs, children }, next: close + 1 };
			}

			if(text[i] === undefined)
			{
				throw new SyntaxIssue(`Unclosed element “${name}” at line ${this.#lineAt(text, open)}`);
			}

			const child = this.#parseElement(text, i);
			children.push(child.element);
			i = child.next;
		}
	}

	/**
	 * @param {string} text
	 * @param {number} i
	 * @returns {{ name: string, value: string, next: number }}
	 */
	#parseAttr(text, i)
	{
		let name = "";
		while(i < text.length && !/[=\s/>]/.test(text[i]))
		{
			name += text[i++];
		}
		if(name === "")
		{
			throw new SyntaxIssue(`Malformed attribute at line ${this.#lineAt(text, i)}`);
		}

		i = this.#skipSpace(text, i);
		if(text[i] !== "=")
		{
			throw new SyntaxIssue(`Attribute “${name}” is missing its value at line ${this.#lineAt(text, i)}`);
		}

		i = this.#skipSpace(text, i + 1);
		const quote = text[i];
		if(quote !== '"' && quote !== "'")
		{
			throw new SyntaxIssue(`Value of attribute “${name}” must be quoted at line ${this.#lineAt(text, i)}`);
		}

		const close = text.indexOf(quote, i + 1);
		if(close === -1)
		{
			throw new SyntaxIssue(`Unterminated value for attribute “${name}” at line ${this.#lineAt(text, i)}`);
		}

		return { name, value: text.slice(i + 1, close), next: close + 1 };
	}

	/**
	 * @param {string} text
	 * @param {number} i
	 */
	#skipSpace(text, i)
	{
		for(;;)
		{
			while(i < text.length && /\s/.test(text[i]))
			{
				i++;
			}
			if(!text.startsWith("<!--", i))
			{
				return i;
			}
			const end = text.indexOf("-->", i);
			if(end === -1)
			{
				throw new SyntaxIssue(`Unterminated comment at line ${this.#lineAt(text, i)}`);
			}
			i = end + 3;
		}
	}

	/**
	 * @param {string} text
	 * @param {number} i
	 */
	#lineAt(text, i)
	{
		return text.slice(0, i).split("\n").length;
	}
};

module.exports = XmlParser;
