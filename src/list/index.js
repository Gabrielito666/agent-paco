/**
 * @file
 * @source ./src/list/index.js
 * @description CLI command that reports which checkers the config would run, without running them
 */

/**
 * @import { PacoConfig } from "../parser/index.js"
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

const Message = require("lapiz-cli/message");
const Command = require("lapiz-cli/command");
const AgentPaco = require("#src/agent-paco/index.js");
const resolveConfigPath = require("#src/config-path/index.js");

/**
 * @typedef {{
 * 	configPath: string
 * }} ListInput
 */

/**
 * walks the config nodes counting checker references, aliases expanded, args stripped
 * @param {PacoConfig} config
 * @returns {Map<string, number>}
 */
const countReferences = (config) =>
{
	/**@type {Map<string, number>}*/
	const counts = new Map();

	const bump = (/**@type {string}*/ token, /**@type {Set<string>}*/ seen) =>
	{
		if(token.startsWith("$alias/"))
		{
			const aliasName = token.slice("$alias/".length);
			if(seen.has(aliasName))
			{
				return;
			}
			const list = config.alias?.[aliasName] ?? [];
			const innerSeen = new Set([...seen, aliasName]);
			list.forEach(inner => bump(inner, innerSeen));
			return;
		}

		const base = token.split(":")[0];
		counts.set(base, (counts.get(base) ?? 0) + 1);
	};

	const walkNode = (/**@type {Record<string, unknown>}*/ node) =>
	{
		for(const [key, value] of Object.entries(node))
		{
			if(key === "$checkers")
			{
				(/**@type {string[]}*/ (value)).forEach(token => bump(token, new Set()));
				continue;
			}
			if(value !== null && typeof value === "object" && !Array.isArray(value))
			{
				walkNode(/**@type {Record<string, unknown>}*/ (value));
			}
		}
	};

	walkNode(config.cwd);

	return counts;
};

/**
 * @extends {Command<ListInput>}
 */
const List = class extends Command
{
	constructor()
	{
		super("list", "Shows the checkers the config would run, without running them", "agent-paco list", { other_names: ["ls"] });
	}

	/**
	 * @param {string[]} rawArgs
	 * @returns {ListInput|MessageError}
	 */
	parseArgs(rawArgs)
	{
		const located = resolveConfigPath(rawArgs);
		if(located instanceof Message)
		{
			return located;
		}

		return { configPath: located };
	}

	/**
	 * @param {ListInput} input
	 * @returns {Message}
	 */
	run(input)
	{
		const loader = new AgentPaco();

		const config = loader.init(input.configPath);
		if(config instanceof Message)
		{
			return config;
		}

		const imported = loader.importCheckers(input.configPath, config);
		if(imported instanceof Message)
		{
			return imported;
		}

		const checkers = [...loader.appendDefaultCheckers(), ...imported];
		const refs = countReferences(config);

		checkers
			.sort((a, b) => a.name.localeCompare(b.name))
			.forEach((checker) =>
			{
				const used = refs.get(checker.name) ?? 0;
				const note = used > 0 ? `used by ${used} node(s)` : "not referenced by the config";
				new Message.Info(`${checker.name} (${checker.type}) — ${note}`).log();
			});

		return new Message.Success(`${checkers.length} checker(s) loaded from “${input.configPath}”`);
	}

};

module.exports = List;
