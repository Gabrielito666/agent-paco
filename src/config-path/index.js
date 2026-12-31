/**
 * @file
 * @source ./src/config-path/index.js
 * @description Resolves the config file a command should read, shared by check and list
 */

/**
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

const fs = require("node:fs");
const path = require("node:path");
const Message = require("lapiz-cli/message");

const CONFIG_NAMES = ["agent-paco.json", "agent-paco.xml"];

/**
 * --config wins, otherwise the first candidate found in cwd
 * @param {string[]} rawArgs
 * @returns {string|MessageError}
 */
const resolveConfigPath = (rawArgs) =>
{
	let configPath = "";

	for(let i = 0; i < rawArgs.length; i++)
	{
		const arg = rawArgs[i];
		if(arg === "--config")
		{
			const value = rawArgs[i + 1];
			if(value === undefined || value.startsWith("-"))
			{
				return new Message.Error("Flag “--config” expects a file path");
			}
			configPath = path.resolve(value);
			i++;
			continue;
		}
		if(arg.startsWith("-"))
		{
			return new Message.Error(`Unknown flag “${arg}”`);
		}
		return new Message.Error(`Unexpected argument “${arg}”`);
	}

	if(configPath === "")
	{
		for(const name of CONFIG_NAMES)
		{
			const candidate = path.resolve(name);
			if(fs.existsSync(candidate))
			{
				configPath = candidate;
				break;
			}
		}
	}

	if(configPath === "")
	{
		return new Message.Error(`No config found, create “${CONFIG_NAMES[0]}” or “${CONFIG_NAMES[1]}” or pass “--config <path>”`);
	}

	if(!fs.existsSync(configPath))
	{
		return new Message.Error(`Config file “${configPath}” does not exist`);
	}

	return configPath;
};

module.exports = resolveConfigPath;
