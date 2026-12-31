/**
 * @file
 * @source ./src/default-checkers/types/index.js
 * @description File checker that reports TypeScript checkJS diagnostics with the exact tsc codes and texts
 */

/**
 * @import { Program, Diagnostic } from "typescript"
 * @typedef {InstanceType<typeof Target.File>} FileTarget
 * @typedef {InstanceType<typeof FileChecker.Message>} AnyMessage
 */

const path = require("node:path");
const FileChecker = require("#src/file-checker/index.js");
const Target = require("#src/target/index.js");

const Types = class extends FileChecker
{
	/**@type {Program|null}*/
	#program = null;
	/**@type {AnyMessage|null}*/
	#failure = null;
	/* once the program couldn’t be built there is nothing to add for the other files */
	#gaveUp = false;

	constructor()
	{
		super("types");
	}

	/**
	 * files outside the program are silently skipped, same as an editor that can’t show
	 * diagnostics for sources the config doesn’t include
	 * @param {FileTarget} target
	 * @returns {void|AnyMessage}
	 */
	validate(target)
	{
		if(this.#program === null)
		{
			if(this.#gaveUp)
			{
				return;
			}
			const failure = this.#setup(path.dirname(target.absolute));
			if(failure !== null)
			{
				this.#gaveUp = true;
				return failure;
			}
		}

		const program = /**@type {Program}*/ (this.#program);
		const ts = require("typescript");

		const sourceFile = program.getSourceFile(target.absolute)
			?? program.getSourceFiles().find(file => path.resolve(file.fileName) === target.absolute);

		if(sourceFile === undefined)
		{
			return;
		}

		const diagnostics = ts.getPreEmitDiagnostics(program, sourceFile)
			.filter((/**@type {Diagnostic}*/ d) => d.category === ts.DiagnosticCategory.Error);

		if(diagnostics.length === 0)
		{
			return;
		}

		const messages = diagnostics.map((/**@type {Diagnostic}*/ d) =>
		{
			const where = d.file !== undefined && d.start !== undefined
				? `line ${d.file.getLineAndCharacterOfPosition(d.start).line + 1}: `
				: "";
			return `${where}TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`;
		});

		return new FileChecker.Message.Error(`${target.path}: ${messages.join("; ")}`);
	}

	/**
	 * one program per run, anchored to the nearest config above the first checked file,
	 * mirroring how editors resolve a workspace root
	 * @param {string} anchorDir
	 * @returns {AnyMessage|null}
	 */
	#setup(anchorDir)
	{
		/**@type {typeof import("typescript")|null}*/
		let ts = null;

		try
		{
			ts = require("typescript");
		}
		catch
		{
			return new FileChecker.Message.Error("checker “types” needs the dev dependency “typescript”, run: pnpm add -D typescript");
		}

		const configPath = ts.findConfigFile(anchorDir, ts.sys.fileExists, "tsconfig.json")
			?? ts.findConfigFile(anchorDir, ts.sys.fileExists, "jsconfig.json");

		if(configPath === undefined)
		{
			return new FileChecker.Message.Error(`checker “types” found no “tsconfig.json” or “jsconfig.json” from “${anchorDir}” upward`);
		}

		/**@type {string[]}*/
		const unreadable = [];

		const parsed = ts.getParsedCommandLineOfConfigFile(configPath, {}, {
			...ts.sys,
			onUnRecoverableConfigFileDiagnostic: (/**@type {Diagnostic}*/ d) => unreadable.push(ts.flattenDiagnosticMessageText(d.messageText, " "))
		});

		if(parsed === undefined || unreadable.length > 0)
		{
			return new FileChecker.Message.Error(`checker “types” can’t read “${configPath}”: ${unreadable.join("; ")}`);
		}

		this.#program = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });

		return null;
	}
};

module.exports = Types;
