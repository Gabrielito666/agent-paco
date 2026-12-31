/**
 * @file
 * @source ./src/agent-paco/index.js
 * @description CLI command that validates a project against the norms declared in the paco config
 */

/**
 * @import { PacoConfig } from "../parser/index.js"
 */

const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const Message = require("lapiz-cli/message");
const Command = require("lapiz-cli/command");
const Checker = require("#src/checker/index.js");
const Target = require("#src/target/index.js");
const resolveConfigPath = require("#src/config-path/index.js");
const Ext = require("#src/default-checkers/ext/index.js");
const Kr = require("#src/default-checkers/kr/index.js");
const Allman = require("#src/default-checkers/allman/index.js");
const LitoStyle = require("#src/default-checkers/lito-style/index.js");
const Quotes = require("#src/default-checkers/quotes/index.js");
const Indent = require("#src/default-checkers/indent/index.js");
const StrictEqual = require("#src/default-checkers/strict-equal/index.js");
const NoVar = require("#src/default-checkers/no-var/index.js");
const Header = require("#src/default-checkers/header/index.js");
const MaxLines = require("#src/default-checkers/max-lines/index.js");
const Naming = require("#src/default-checkers/naming/index.js");
const Types = require("#src/default-checkers/types/index.js");
const JsonParser = require("#src/json-parser/index.js");
const XmlParser = require("#src/xml-parser/index.js");
const Propagator = require("#src/propagator/index.js");

/**
 * @typedef {InstanceType<typeof Message.Error>} MessageError
 */

/**
 * @typedef {{
 * 	configPath: string
 * }} CheckInput
 */

const DEFAULT_SPREAD = ["js", "mjs", "cjs", "jsx", "ts", "tsx", "json", "md", "css", "scss", "html", "xml", "yml", "yaml"];

/* entries in flight per batch, sized for network bound checkers, sync ones resolve instantly anyway */
const BATCH_SIZE = 16;

/**
 * @extends {Command<CheckInput>}
 */
const AgentPaco = class extends Command
{
	constructor()
	{
		super(
			"check",
			"Validates the project against the norms declared in the paco config",
			"agent-paco --config agent-paco.json",
			{ other_names: ["run", "validate"] }
		);
	}

	/**
	 * @param {string[]} rawArgs
	 * @returns {CheckInput|MessageError}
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
	 * Reads and parses the config file, the parser is picked by extension
	 * @param {string} configPath
	 * @returns {PacoConfig|MessageError}
	 */
	init(configPath)
	{
		const ext = path.extname(configPath);

		if(ext !== ".json" && ext !== ".xml")
		{
			return new Message.Error(`Unsupported config extension “${ext}”, expected “.json” or “.xml”`);
		}

		const text = fs.readFileSync(configPath, "utf8");
		const parser = ext === ".xml" ? new XmlParser() : new JsonParser();

		return parser.parse(text);
	}

	/**
	 * @returns {Checker[]}
	 */
	appendDefaultCheckers()
	{
		return [new Ext(), new Kr(), new Allman(), new LitoStyle(), new Quotes(), new Indent(), new StrictEqual(), new NoVar(), new Header(), new MaxLines(), new Naming(), new Types()];
	}

	/**
	 * local paths resolve against the config folder, $packages names resolve
	 * from the project being checked, not from wherever paco itself lives;
	 * a suite exports an array of checker classes and $packages/pkg/name picks
	 * one of them by its real name, the one declared in super()
	 * @param {string} configPath
	 * @param {PacoConfig} config
	 * @returns {Checker[]|MessageError}
	 */
	importCheckers(configPath, config)
	{
		const projectRequire = Module.createRequire(path.join(process.cwd(), "index.js"));

		/**@type {Checker[]}*/
		const imported = [];

		for(const entry of config.import)
		{
			const isPackage = entry.startsWith("$packages/");

			let specifier = entry;
			let wanted = "";

			if(isPackage)
			{
				const segments = entry.slice("$packages/".length).split("/");
				const pkgSegments = segments[0].startsWith("@") ? 2 : 1;
				specifier = segments.slice(0, pkgSegments).join("/");
				wanted = segments.slice(pkgSegments).join("/");
			}

			/**@type {unknown}*/
			let module;

			try
			{
				module = isPackage
					? projectRequire(specifier)
					: require(path.resolve(path.dirname(configPath), entry));
			}
			catch(err)
			{
				const reason = err instanceof Error ? err.message : String(err);
				return new Message.Error(`import “${entry}” couldn’t be loaded: ${reason}`);
			}

			const exported = typeof module === "function" ? [module] : module;

			if(!Array.isArray(exported))
			{
				return new Message.Error(`import “${entry}” doesn’t export a checker class or an array of them`);
			}

			/**@type {Checker[]}*/
			const instances = [];

			for(const item of exported)
			{
				if(typeof item !== "function")
				{
					return new Message.Error(`import “${entry}” doesn’t export checker classes`);
				}

				const instance = new item();
				if(!(instance instanceof Checker))
				{
					return new Message.Error(`import “${entry}” exports something that isn’t a Checker`);
				}
				instances.push(instance);
			}

			if(wanted !== "")
			{
				const picked = instances.find(instance => instance.name === wanted);
				if(picked === undefined)
				{
					return new Message.Error(`“${specifier}” has no checker “${wanted}”, it offers: ${instances.map(instance => instance.name).join(", ")}`);
				}
				imported.push(picked);
				continue;
			}

			imported.push(...instances);
		}

		return imported;
	}

	/**
	 * @param {CheckInput} input
	 * @returns {Promise<Message>}
	 */
	async run(input)
	{
		const config = this.init(input.configPath);
		if(config instanceof Message)
		{
			return config;
		}

		const imported = this.importCheckers(input.configPath, config);
		if(imported instanceof Message)
		{
			return imported;
		}

		const checkers = [...this.appendDefaultCheckers(), ...imported];
		if(checkers.length === 0)
		{
			return new Message.Warn("No checkers to run");
		}

		const propagated = new Propagator(config, checkers, DEFAULT_SPREAD).run(process.cwd());
		if(propagated instanceof Message)
		{
			return propagated;
		}

		for(const missingPath of propagated.missing)
		{
			new Message.Warn(`Configured path “${missingPath}” was not found`).log();
		}

		let failures = 0;

		for(let i = 0; i < propagated.entries.length; i += BATCH_SIZE)
		{
			const batch = propagated.entries.slice(i, i + BATCH_SIZE);
			const settled = await Promise.allSettled(batch.map(entry => this.#runEntry(entry)));

			for(const outcome of settled)
			{
				if(outcome.status === "rejected")
				{
					throw outcome.reason;
				}

				outcome.value.lines.forEach(line => line.log());
				failures += outcome.value.failures;
			}
		}

		if(failures > 0)
		{
			return new Message.Error(`${failures} norm violation(s) found`);
		}

		return new Message.Success("the project passes paco");
	}

	/**
	 * runs the checkers of one entry in order, buffering the messages so batches
	 * can resolve out of order without making the report non deterministic
	 * @param {{ type: string, path: string, checkers: import("../propagator/index.js").PropagatedEntry["checkers"] }} entry
	 * @returns {Promise<{ lines: Message[], failures: number }>}
	 */
	async #runEntry(entry)
	{
		const absolute = path.resolve(entry.path);
		const targetClass = entry.type === "folder" ? Target.Folder : Target.File;

		/**@type {Message[]}*/
		const lines = [];
		let failures = 0;

		for(const ref of entry.checkers)
		{
			const target = new targetClass(entry.path, absolute, ref.args);
			const result = await ref.checker.validate(target);
			if(result instanceof Message.Error)
			{
				failures++;
				lines.push(new Message.Error(`“${entry.path}” failed checker “${ref.checker.name}”`));
				lines.push(result);
			}
			else if(result instanceof Message)
			{
				lines.push(result);
			}
		}

		return { lines, failures };
	}
};

module.exports = AgentPaco;
