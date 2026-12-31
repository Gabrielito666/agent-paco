/**
 * @file
 * @source ./src/default-checkers/indent/index.js
 * @description File checker that enforces a consistent indentation unit
 */

/**
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 * @typedef {InstanceType<typeof FileChecker.Message>} AnyMessage
 */

const path = require("node:path");
const FileChecker = require("#src/file-checker/index.js");
const Target = require("#src/target/index.js");

const JS_EXTENSIONS = ["js", "mjs", "cjs"];

const Indent = class extends FileChecker
{
	constructor()
	{
		super("indent");
	}

	/**
	 * comment continuation lines align freely, their prefix isn’t indentation
	 * @param {FileTarget} target
	 * @returns {void|AnyMessage}
	 */
	validate(target)
	{
		if(!JS_EXTENSIONS.includes(path.extname(target.path).slice(1)))
		{
			return;
		}

		const mode = (target.args ?? [])[0];
		const spaces = /^(\d+)s$/.exec(mode ?? "");

		if(mode !== "tab" && spaces === null)
		{
			return new FileChecker.Message.Error(`checker “indent” needs the arg “tab” or “<N>s”, got “${mode ?? "(none)"}”`);
		}

		const width = spaces === null ? 0 : Number(spaces[1]);

		/**@type {string[]}*/
		const violations = [];

		target.text.split("\n").forEach((line, i) =>
		{
			const trimmed = line.trimStart();

			if(trimmed === "")
			{
				if(line !== "")
				{
					violations.push(`line ${i + 1}: whitespace-only line`);
				}
				return;
			}

			const prefix = line.slice(0, line.length - trimmed.length);

			if(trimmed.startsWith("*") || trimmed.startsWith("//") || trimmed.startsWith("/*"))
			{
				return;
			}

			if(mode === "tab")
			{
				if(prefix.includes(" "))
				{
					violations.push(`line ${i + 1}: indented with spaces, indent:tab wants tabs`);
				}
				return;
			}

			if(prefix.includes("\t"))
			{
				violations.push(`line ${i + 1}: indented with a tab, indent:${width}s wants spaces`);
			}
			else if(prefix.length % width !== 0)
			{
				violations.push(`line ${i + 1}: ${prefix.length} spaces isn’t a multiple of ${width}`);
			}
		});

		if(violations.length > 0)
		{
			const shown = violations.slice(0, 10).join("; ");
			const rest = violations.length > 10 ? ` (+${violations.length - 10} more)` : "";
			return new FileChecker.Message.Error(`${target.path}: ${shown}${rest}`);
		}
	}
};

module.exports = Indent;
