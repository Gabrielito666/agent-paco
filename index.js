#!/usr/bin/env node

/**
 * @file
 * @source ./index.js
 * @description CLI entry point, injects the check command when none was given and runs the program
 */

const Program = require("lapiz-cli/program");
const AgentPaco = require("#src/agent-paco/index.js");
const Init = require("#src/init/index.js");
const List = require("#src/list/index.js");

/* lapiz-cli has no fallback command, so an absent command (or a bare flag) becomes the check command */
if(!process.argv[2] || process.argv[2].startsWith("-"))
{
	process.argv.splice(2, 0, "check");
}

const program = new Program("agent-paco", "", new AgentPaco(), new Init(), new List());

/* programming errors like an invalid checker name must crash loudly, lapiz would only log them */
program.attachErrorHandler(err =>
{
	throw err;
});

program.run();
