/**
 * @file
 * @source ./src/init/index.js
 * @description Creates a starter agent-paco config in the current directory
 */

/**
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

const fs = require("node:fs");
const path = require("node:path");
const Message = require("lapiz-cli/message");
const Command = require("lapiz-cli/command");

const CANDIDATES = ["agent-paco.json", "agent-paco.xml"];

const STARTER = `{
	"import": [],
	"cwd": {
		"$checkers": []
	}
}
`;

/**
 * @extends {Command<void>}
 */
const Init = class extends Command
{
	constructor()
	{
		super("init", "Creates a starter agent-paco config in the current directory", "agent-paco init");
	}

	/**
	 * @param {string[]} rawArgs
	 * @returns {void|MessageError}
	 */
	parseArgs(rawArgs)
	{
		if(rawArgs.length > 0)
		{
			return new Message.Error("“init” does not accept arguments");
		}
	}

	/**
	 * @returns {Message}
	 */
	run()
	{
		const existing = CANDIDATES.find(name => fs.existsSync(path.resolve(name)));
		if(existing !== undefined)
		{
			return new Message.Warn(`“${existing}” already exists, nothing to do`);
		}

		fs.writeFileSync(path.resolve(CANDIDATES[0]), STARTER);

		return new Message.Success(`created “${CANDIDATES[0]}”`);
	}
};

module.exports = Init;
